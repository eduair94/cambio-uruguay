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
        body: 'Empecemos por lo más importante, porque es donde circula más mito. En Uruguay no pagar un préstamo NO es un delito: es un incumplimiento civil de un contrato, igual que si no pagás el alquiler o una factura. Y no existe la prisión por deudas. Lo dice la Constitución en su artículo 52 —«Nadie podrá ser privado de su libertad por deudas»— y lo repite el Pacto de San José de Costa Rica en el artículo 7.7, que Uruguay ratificó por la Ley 15.737. La única excepción es la deuda de alimentos (pensión alimenticia); las deudas bancarias, comerciales o de tarjeta nunca llevan a la cárcel por el solo hecho de no pagarlas. Entonces «me van a meter preso» es falso para un préstamo común. Ahora bien, que no vayas preso no significa que no pase nada: pasa, y bastante, pero por la vía civil, que es de lo que hablamos a continuación.',
      },
      {
        heading: 'Lo que sí pasa: mora, juicio ejecutivo y embargo',
        body: 'Cuando dejás de pagar, el banco no llama a la policía: activa el cobro civil. Primero corren la mora y los intereses moratorios sobre el saldo vencido, con un límite: si superan los topes que publica el BCU se configura usura (Ley 18.212) y el acreedor pierde el derecho a cobrar esos intereses y cargos. Después suele ceder el vale a un estudio jurídico, que promueve un juicio ejecutivo. Ojo con esto: el pagaré que firmaste al sacar el préstamo es «título ejecutivo», así que el juez condena a pagar y decreta el embargo genérico de tus bienes ANTES de notificarte la demanda (Código General del Proceso, arts. 353 a 355). O sea, te enterás con el embargo ya trabado. A eso se suma el registro negativo, que para muchos es la consecuencia más dura y más larga.',
      },
      {
        heading: '«No tengo bienes ni ingresos, vivo con mi madre»: qué pueden embargar',
        body: 'Este es tu escenario, así que vamos al detalle. Solo tu propio patrimonio responde por tu deuda: los bienes de tu madre no se tocan, porque la garantía de un acreedor son «los bienes todos del deudor», no los de un tercero (Código Civil, art. 2372). Su casa y su cuenta están fuera, salvo que le hayas puesto bienes tuyos a nombre de ella para esconderte (ahí hay acción revocatoria). Si no tenés nada registrable ni ingresos formales, en los hechos puede no haber nada útil para embargar. Y aunque consigas un empleo en blanco, el sueldo, la jubilación y la pensión son inembargables por deuda bancaria común: solo se retiene hasta un tercio por tributos o alimentos (CGP art. 381). También son inembargables los muebles del hogar y las herramientas de tu oficio. Pero atención: «no tener nada hoy» no borra la deuda.',
      },
      {
        heading: 'La deuda no desaparece, y la prescripción no corre por irte',
        body: 'Que hoy no haya nada para embargar no extingue la obligación: la deuda sigue viva, sumando intereses, y la sentencia conserva fuerza ejecutiva por años. Si mañana comprás un auto, heredás o cobrás en blanco, te lo pueden ejecutar reiterando el embargo (CGP arts. 371 y ss.). ¿Y la prescripción? Existe —según el instrumento, la acción del vale prescribe a los 4 años y la acción personal ordinaria a los 10 (Código Civil art. 1216, reforma de la LUC)—, pero tiene tres trampas. Uno: no opera sola; hay que oponerla como excepción en el juicio y el juez no puede declararla de oficio (art. 1191). Dos: se interrumpe y vuelve a cero si el banco te demanda o si vos reconocés la deuda (pagás una cuota, refinanciás). Tres: irte del país no suspende ni acelera el plazo. Fugarte no «asegura» la prescripción.',
      },
      {
        heading: 'Irte a Brasil no borra nada (y puede complicarlo)',
        body: 'Mudarte al exterior no extingue la deuda ni frena el juicio, que sigue su curso acá. Cobrarte en Brasil es jurídicamente posible pero engorroso: el banco necesitaría una sentencia firme uruguaya y luego pedir su reconocimiento por el Protocolo de Las Leñas del Mercosur (Ley 16.971), con homologación exclusiva del Superior Tribunal de Justiça y ejecución posterior con abogado allá. Por el costo, para montos chicos casi nunca se persigue afuera; pero es un derecho que el acreedor conserva, y apenas volvés a Uruguay te ejecutan directo. Y acá aparece el riesgo que conviene mirar de frente: irse «para no pagar» puede dejar de ser un simple incumplimiento civil. La insolvencia fraudulenta (Código Penal art. 255) contempla justamente al deudor que «se traslada al extranjero» para sustraerse al pago. Es un delito de instancia privada, que denuncia el acreedor y recién tras fracasar el cobro civil, pero existe.',
      },
      {
        heading: 'Cuándo el impago se vuelve penal, y las salidas legítimas',
        body: 'Para que haya estafa (Código Penal art. 347) no alcanza con no pagar: tiene que haber existido un engaño o ardid desde el inicio, con la intención de no devolver ya al momento de contratar (por ejemplo, declarar ingresos falsos o usar identidad ajena). Tomar un preaprobado real, con tus datos verdaderos, y después no poder pagar, en principio queda en lo civil. Es casuístico y de prueba difícil, pero no es un riesgo puramente teórico. La conclusión honesta: la fuga no borra la deuda, te arruina el crédito por años y puede escalar de lo civil a lo penal. Si estás sin ingresos, la salida sana es no tomar el préstamo; y si ya estás endeudado, renegociar o refinanciar con el banco antes de caer en mora, y usar los canales legítimos: Defensa del Consumidor del MEF (Ley 17.250), los topes de usura del BCU y el Consultorio Jurídico gratuito de la UdelaR. Esto es información general, no asesoramiento legal: para tu caso, consultá a un abogado.',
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
        a: 'No. No pagar un préstamo es un incumplimiento civil, no un delito, y en Uruguay no existe prisión por deudas: lo garantizan la Constitución (art. 52) y el Pacto de San José de Costa Rica (art. 7.7). La única excepción es la deuda de alimentos, no las deudas bancarias o de tarjeta. Otra cosa es si desde el inicio hubo engaño (estafa) o si te fugás del país ocultando bienes para no pagar (insolvencia fraudulenta): esas figuras penales son excepcionales y hay que probarlas, pero existen.',
      },
      {
        q: 'Si no tengo bienes ni trabajo formal, ¿pueden embargarme algo?',
        a: 'Si no tenés bienes registrables ni ingresos formales, en los hechos puede no haber nada útil para embargar. Y aunque consigas empleo en blanco, el sueldo, la jubilación y la pensión son inembargables por una deuda bancaria común: solo se retiene hasta un tercio por deudas tributarias o pensión alimenticia (CGP art. 381). También son inembargables los muebles del hogar y las herramientas de tu oficio. Pero la deuda no desaparece: sigue con intereses y te la pueden ejecutar si en el futuro adquirís bienes o ingresos.',
      },
      {
        q: '¿Pueden embargar la casa o la cuenta de mi madre por mi deuda?',
        a: 'No. Solo tu propio patrimonio responde por tu deuda: la garantía del acreedor son «los bienes todos del deudor», no los de un tercero (Código Civil art. 2372). La casa, la cuenta y los bienes de tu madre están fuera de alcance por una deuda que es tuya. La única salvedad es que le hayas traspasado bienes tuyos a nombre de ella para esconderte del acreedor: en ese caso se puede atacar ese traspaso con la acción revocatoria (pauliana), pero se trata de bienes que eran tuyos, no del patrimonio propio de tu madre.',
      },
      {
        q: 'Si me voy a Brasil y no vuelvo, ¿se borra la deuda?',
        a: 'No. Irte del país no extingue la deuda ni frena el juicio, que sigue su curso en Uruguay, y la prescripción tampoco corre a tu favor por ausentarte. Cobrarte en Brasil es posible pero costoso: el banco necesita sentencia firme uruguaya y homologación ante el STJ vía Protocolo de Las Leñas (Ley 16.971), algo que rara vez se hace por montos chicos. Pero apenas reingresás a Uruguay te ejecutan directo, y el antecedente en el Clearing y el BCU te espera. Peor aún: irse «para no pagar» puede configurar insolvencia fraudulenta (Código Penal art. 255).',
      },
      {
        q: '¿La deuda prescribe si dejo pasar el tiempo?',
        a: 'Puede prescribir, pero no es tan simple. Según el instrumento, la acción del vale/pagaré prescribe a los 4 años y la acción personal ordinaria a los 10 (Código Civil art. 1216, reforma de la LUC). Tres advertencias: la prescripción no opera sola, hay que oponerla como excepción en el juicio (el juez no la declara de oficio, art. 1191); se interrumpe y vuelve a cero si el banco te demanda o si vos reconocés la deuda (pagar una cuota, refinanciar); e irte del país no la suspende ni la acelera. No es una estrategia para «esperar y evadir».',
      },
      {
        q: '¿Qué conviene hacer si tengo un preaprobado pero no puedo pagarlo?',
        a: 'Si estás sin ingresos, lo más sano es no tomarlo: un preaprobado es una oferta comercial del banco, no plata que te sobre, y sin capacidad de pago solo te endeuda y te arruina el historial en el Clearing y el BCU por años. Si ya tenés deudas, lo mejor es renegociar o refinanciar con la institución antes de caer en mora (reprogramar plazos, bajar la cuota, unificar). Y tenés canales legítimos: el Área de Defensa del Consumidor del MEF (Ley 17.250), los topes de usura del BCU y el Consultorio Jurídico gratuito de la Facultad de Derecho de la UdelaR.',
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
        body: 'Antes de fijar la mudanza, identificá el régimen del alquiler, su vencimiento y la cláusula de salida anticipada. El contrato obliga a las partes y puede terminarse de común acuerdo, según los artículos 1291 y 1294 del Código Civil. Para irte durante el plazo, revisá si hay una cláusula que lo permita, un acuerdo con el arrendador o una causa legal aplicable. No des por hecho que cumplir seis meses o un año te habilita a salir sin otras condiciones. Si el contrato va a vencer, revisá por separado cómo evitar una renovación o prórroga. Fuentes sobre régimen de salida, comunicaciones y trámite CGN consultadas el 8/11/2026; documentación BHU consultada el 3/11/2026.',
      },
      {
        heading: 'Qué significan los 30 días del régimen sin garantía',
        body: 'No todo alquiler sin depósito pertenece al régimen especial de la LUC. El artículo 421 de la Ley 19.889 exige conjuntamente destino de vivienda, ausencia de garantías de cualquier naturaleza, contrato escrito, plazo y precio expresos, y que las partes hayan manifestado su voluntad de acogerse a ese régimen. Para esos contratos, el artículo 422 prevé la prórroga si ninguna parte notifica lo contrario dentro de los treinta días anteriores al vencimiento. Esa regla trata la prórroga al vencer, no una autorización general para irse en cualquier momento avisando treinta días antes. En otro régimen o ante una salida anticipada, verificá la cláusula y la norma aplicable; no traslades automáticamente ese plazo.',
      },
      {
        heading: 'Preaviso y penalidad: pedí el fundamento de cada importe',
        body: 'Buscá qué cláusula permite terminar antes, desde cuándo puede usarse, cómo exige comunicarlo y qué costo establece. Si acordás una salida con el arrendador, dejá por escrito la fecha de finalización, la entrega de llaves y los saldos que se reconocen. La penalidad por salida anticipada es distinta de los alquileres, servicios o daños que se reclamen. Pedí un detalle de cada concepto y su fundamento antes de aceptar una liquidación. No apliques por defecto sesenta días de preaviso ni uno o dos meses de penalidad. El artículo 1785 del Código Civil prevé el pago del precio correspondiente al tiempo que falta si el arrendatario devuelve la cosa antes del término convenido. Su aplicación al caso requiere revisar el régimen, las cláusulas de salida y los acuerdos o causas legales que correspondan: no significa que todos los contratos deban liquidarse de la misma forma.',
      },
      {
        heading: 'Cómo comunicar la salida y conservar prueba',
        body: 'Usá el medio que corresponda según el contrato, el régimen y el trámite de la garantía. Si se exige un telegrama colacionado o una actuación notarial, cumplí esa formalidad y conservá la constancia de contenido y recepción. La Ley 18.600 reconoce valor jurídico a los documentos electrónicos, pero mantiene las reglas que rigen cada acto: no permite afirmar que cualquier correo o WhatsApp sea suficiente para rescindir, ni que nunca pueda servir como prueba. Dejá clara la fecha que proponés, identificá el contrato y guardá las respuestas. Si se discuten la recepción, la firma o el plazo, consultá antes de dar por terminado el alquiler.',
      },
      {
        heading: 'Con garantía CGN hay que tramitar la rescisión',
        body: 'La ficha de CGN actualizada el 4/11/2026 permite gestionar la entrega cuando venció el plazo. Si sigue vigente, pide autorización del arrendador o la aplicación de la cláusula de rescisión anticipada emitida por sus inspectores, cuando corresponda. Para la vía con inspección se presenta el formulario firmado y se entregan las llaves con la finca vacía y limpia; la agenda es en línea y la presentación continúa presencialmente. Seguí la ficha y su documentación según tu situación. La CGN aclara además que rescindir no extingue las deudas pendientes. No basta con avisar informalmente al garante ni con mudarte para considerar cerrado el contrato.',
      },
      {
        heading: 'Entrega de llaves, depósito y otras garantías',
        body: 'Coordiná la entrega y guardá una constancia con la fecha, el estado de la vivienda y los saldos que queden pendientes. Con otra garantía, consultá su procedimiento de cierre y conservá la confirmación. Si tenés un depósito en el BHU, usá los requisitos de retiro de esa cuenta: la documentación consultada el 3/11/2026 distingue el retiro autorizado y el desacuerdo que requiere la vía judicial. El fin del alquiler no libera automáticamente esos fondos ni habilita a una parte a decidir por sí sola cuánto retirar. La guía específica explica el trámite y sus límites.',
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
      'Comparativa: las garantías de retención (Contaduría, ANDA, fondo estatal) cobran 3 % mensual y las aseguradoras no publican la prima. Topes del 30 al 40 %.',
    tag: 'GARANTÍAS',
    updatedAt: '2026-09-15',
    sections: [
      {
        heading: 'Qué es una garantía y por qué te la piden',
        body: 'Cuando alquilás, el propietario quiere seguridad de que va a cobrar aunque vos dejes de pagar. La garantía es exactamente eso: un tercero que responde por vos si no cumplís, y sin ella casi ninguna inmobiliaria te va a tomar la solicitud. No es lo mismo que el depósito, que es plata tuya inmovilizada y vuelve al final del contrato si no dejás deudas ni daños. La garantía la emite una institución que cobra por el riesgo y que, si tiene que pagar, después te lo reclama a vos. Queda una vía más, que no cuesta plata pero depende de a quién conozcas: el garante propietario, una persona con un inmueble en Uruguay que responde por vos y que el propietario puede rechazar. Cuál podés usar no lo elegís del todo: cada una pide un tipo de ingreso, una antigüedad mínima y pone un tope al alquiler que te garantiza, atado a lo que ganás.',
        links: [{ label: 'El depósito de alquiler', to: '/guias/deposito-de-alquiler-uruguay' }],
      },
      {
        heading: 'La comparativa, en una tabla',
        body: 'La tabla junta las siete alternativas que funcionan hoy en el mercado uruguayo. Leéla por familias. Las de retención, que son la Contaduría, ANDA y FIDECIU, no te cobran una prima adelantada: descuentan el alquiler de tu sueldo o tu pasividad y se quedan con un porcentaje mensual. La Contaduría, ANDA y el fondo del Ministerio publican ese porcentaje y es el 3 %, que en los dos programas estatales se cobra a cada parte; FIDECIU no publica el suyo. Los seguros de fianza, que son Porto Seguro, Sura y Mapfre, funcionan al revés: pagás una prima, la aseguradora le cubre al propietario el alquiler impago, los daños y los consumos, y después te lo reclama a vos. Ninguna de las tres publica el precio en su sitio, las tres te mandan al cotizador. Y abajo está el Fondo de Garantía de Alquiler del Ministerio, que no compite con las demás: es para ingresos formales bajos y te excluye si ya calificás en la Contaduría.',
        table: {
          headers: ['Garantía', 'Cuánto cuesta', 'Cuánto podés alquilar', 'Quién puede', 'Demora'],
          rows: [
            [
              'Contaduría (SGA)',
              '3 % del alquiler a cada parte, más retención de IRPF salvo exoneración',
              'hasta el 40 % del sueldo o pasividad nominal',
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
              'no publica el costo: cotizador online (alrededor de un mes de alquiler por año, según relevamientos)',
              'no publica el tope',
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
              'no publica el costo: simulador online (alrededor del 80 % de un mes por año, según relevamientos)',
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
        body: 'El Servicio de Garantía de Alquileres de la Contaduría General de la Nación es el trámite más viejo del país y no es sólo para funcionarios públicos: también entran los empleados de empresas privadas inscriptas en el registro del SGA, con 6 meses de antigüedad, y los jubilados y pensionistas. La solicitud no tiene costo, pero una vez que arranca el descuento se cobra el 3 % del alquiler a cada parte, y sobre el alquiler se retiene el 10,5 % por IRPF salvo que tramites la exoneración. El tope es duro: la garantía se limita al 40 % del sueldo, jubilación o pensión nominal. Necesitás el Informe de Líquido Disponible, que vence a los 30 días corridos de emitido, así que no lo pidas antes de tiempo. Al propietario se le paga sólo por transferencia bancaria, dentro de los primeros días hábiles del mes: las propias páginas oficiales no coinciden en cuál es el día exacto.',
      },
      {
        heading: 'ANDA: afiliarte y descontar del sueldo',
        body: 'ANDA es una asociación mutual, así que primero te hacés socio y después pedís la garantía. El servicio cuesta el 3 % mensual del alquiler garantizado y aparte pagás la cuota social, cuyo monto no está publicado en el sitio de ANDA: hay que preguntarlo antes de comparar contra un seguro. El tope de ingreso es el más alto del mercado privado, hasta el 40 % de tu ingreso nominal, el mismo que da el Estado. La antigüedad cambia según cómo trabajes: 4 meses si sos dependiente privado, 1 mes si sos público presupuestado, ninguna si sos jubilado o pensionista, y certificado de contador o escribano si sos independiente. Con la documentación completa contestan en 24 a 48 horas hábiles y el contrato tiene que ser de 1 año como mínimo. Cubren el alquiler, los daños según su propia tabla de desperfectos y los gastos del inmueble que te tocan a vos; el propietario cobra el 14 de cada mes.',
      },
      {
        heading: 'Porto Seguro: análisis en el día',
        body: 'Porto Seguro es de las que resuelven antes: hace el análisis de crédito en el día y no te pide fiador solidario. Podés arrancar el trámite sin tener el apartamento elegido, porque el análisis te queda vigente 60 días, algo que sirve cuando todavía estás visitando. La cobertura para el propietario llega hasta 36 meses de alquiler impago, con honorarios de abogado y costas judiciales incluidos, daños al inmueble hasta 5 veces el valor del alquiler, y gastos comunes, tributos domiciliarios y saneamiento hasta el 30 % del alquiler mensual. El costo no está publicado: hay que pasar por el cotizador con el monto real del alquiler. Los relevamientos de terceros lo ubican alrededor de un mes de alquiler por año, pero es una estimación de mercado y no una cifra de la compañía. Se paga por el portal, en Abitab o Redpagos, por débito automático o en cuotas con tarjeta.',
      },
      {
        heading: 'Sura: 24 meses y consumos',
        body: 'Sura cubre hasta 24 meses de alquiler impago, un techo más bajo que el de Porto y Mapfre, pero detalla bien los consumos: OSE, UTE y gas hasta el 25 % del alquiler mensual con tope de 6 meses, gastos comunes hasta el 35 % con tope de 24 meses, daños hasta 5 veces el valor del alquiler, una cobertura de accidentes personales y la gestión del desalojo por incumplimiento. Aceptan trabajadores dependientes nacionales y extranjeros, independientes con 1 año de actividad, jubilados y pensionistas menores de 80 años y perceptores de renta o pensión alimenticia. Si sos unipersonal o sociedad de hecho te piden 1 año y certificados de BPS y DGI al día; si sos empresa, 2 años. El costo tampoco está publicado: se cotiza por la app de Sura o escribiendo a garantia@segurossura.com.uy. Los relevamientos de terceros hablan de alrededor del 70 % de un mes de alquiler, cifra que la compañía no confirma.',
      },
      {
        heading: 'Mapfre: 30 % de los ingresos, hasta cinco personas',
        body: 'Mapfre publica la regla de ingreso más explícita de las aseguradoras: el alquiler mensual no puede ser mayor al 30 % del monto total de ingresos declarados, y para llegar a ese número podés sumar los ingresos de hasta 5 personas, que es lo que salva el caso de alquilar con tu pareja, con amigos o con un codeudor. La antigüedad que piden es corta, 3 meses si sos dependiente, 1 año si sos independiente o vivís de rentas, y aceptan jubilados y pensionistas. Del lado del propietario cubren hasta 36 meses de alquiler, gastos comunes hasta 3 meses, cada servicio hasta 3 meses, tributos domiciliarios hasta 4 y daños hasta 6 meses de alquiler, con todos los costos del proceso legal a cargo de la aseguradora. La póliza es anual y renovable. El costo sale del simulador; los relevamientos lo ubican alrededor del 80 % de un mes por año. Aprobado el análisis, tenés 30 días para contratar.',
      },
      {
        heading: 'Si tus ingresos son bajos o tenés entre 18 y 29: el fondo del Ministerio',
        body: 'El Fondo de Garantía de Alquiler del Ministerio de Vivienda, la Agencia Nacional de Vivienda y la Contaduría es otra cosa: está pensado para núcleos con ingreso líquido formal de 15 a 100 UR, y excluye a jubilados, pensionistas, funcionarios públicos y empleados de empresas con convenio con la Contaduría, que ya tienen el programa general. El certificado se tramita gratis; después se paga el 3 % mensual a cada parte más un depósito único: 24 % del monto de la garantía en el plan general y 12 % en el de jóvenes; las páginas oficiales no aclaran si la diferencia es un beneficio del plan joven. El alquiler garantizado no puede pasar de 18 UR, o 21 en vivienda promovida. El plan joven, de 18 a 29 años, llega a 22,5 UR, admite grupos de hasta 5 con 30 UR de ingreso colectivo y limita el alquiler al 40 % del ingreso. Aprobado el certificado, tenés 120 días para conseguir vivienda. Si no entrás en ninguno, FIDECIU retiene del sueldo y resuelve en 48 horas, sin publicar su costo.',
      },
      {
        heading: 'Cuál te conviene, según tu caso',
        body: 'Si sos funcionario público, pasivo o trabajás en una empresa inscripta en el SGA con 6 meses de antigüedad, empezá por la Contaduría: no hay prima adelantada y el 3 % mensual es de lo más barato que vas a encontrar. Si sos privado con poca antigüedad, mirá ANDA, que pide 4 meses, o Mapfre, que pide 3, y pedí las dos cotizaciones antes de decidir, porque el seguro se paga por adelantado y la mutual mes a mes. Si tenés que firmar ya, Porto Seguro analiza en el día. Si el alquiler que buscás entra en las 18 UR, el fondo del Ministerio sale más barato que cualquier privado. Y si tu ingreso no está formalizado, si estás en el clearing o si no tenés ninguna garantía a mano, hay caminos propios para cada caso.',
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
        a: 'Depende de la familia. La Contaduría, ANDA y el fondo del Ministerio se quedan con un 3 % mensual del alquiler, cobrado a cada parte en los dos programas estatales. Las aseguradoras no publican la prima: hay que pasar por el cotizador. Según relevamientos, Porto Seguro ronda un mes de alquiler por año, Sura alrededor del 70 % de un mes y Mapfre alrededor del 80 %. FIDECIU tampoco publica el suyo.',
      },
      {
        q: '¿La Contaduría es sólo para funcionarios públicos?',
        a: 'No. También pueden usarla los jubilados y pensionistas y los empleados de empresas privadas inscriptas en el registro del Servicio de Garantía de Alquileres, en todos los casos con 6 meses de antigüedad. Lo que no admite, según lo publicado, son los trabajadores independientes: para ellos quedan ANDA, FIDECIU o un seguro de fianza.',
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
        body: 'El depósito respalda posibles adeudos del alquiler. En la cuenta del BHU el dinero pertenece al depositante, que puede ser el inquilino u otra persona que aporte los fondos. El beneficiario puede ser el arrendador, administrador o propietario que figure en la cuenta. Tener el dinero a tu nombre no permite retirarlo libremente: hay condiciones para liberarlo. Esta guía explica el depósito comprendido en el Decreto-Ley 14.219 y, por separado, el trámite del BHU. El alquiler adelantado, los seguros de fianza, las garantías personales y el régimen especial de alquiler sin garantía tienen reglas diferentes.',
      },
      {
        heading: 'Cuánto pueden pedir y en qué moneda',
        body: 'El artículo 38 del Decreto-Ley 14.219 fija estos máximos para el depósito en garantía. El monto concreto se acuerda: cinco meses no es un mínimo obligatorio. La Ley 18.795, artículo 25, establece que estos depósitos se realizan en Unidades Indexadas y no generan intereses. También habilita a bancos y cooperativas de intermediación financiera a recibirlos; no establece exclusividad del BHU. Si tu contrato pertenece a un régimen especial, verificá su encuadre antes de aplicar esta regla.',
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
        body: 'Según la documentación del BHU consultada el 3/11/2026, la comisión de constitución es del 5% sobre los montos depositados, no gravada por IVA. Ese costo es distinto del dinero que queda como garantía. La cuenta no tiene mantenimiento administrativo y permite acordar hasta diez cuotas con el arrendador. Para la apertura pide identificación vigente y constancias de domicilio e ingresos; las especificaciones detallan alternativas según quién intervenga. Consultá los requisitos antes de iniciar la solicitud. Al retirar puede haber cargos por el medio de pago: el BHU publica 10 UI para transferencias y 100 UI para letras de cambio.',
      },
      {
        heading: 'Cómo retirar cuando hay acuerdo',
        body: 'Para retirar total o parcialmente en el BHU, el depositante necesita autorización expresa del beneficiario. Coordiná la cita y el formulario FO.AHR.39 de autorización de retiro, y llevá documento vigente. Si algún firmante no concurre, el formulario requiere certificación notarial de su firma; poderes y fallecimientos tienen requisitos propios. El final del contrato no libera automáticamente la cuenta. Revisá también el medio de cobro y sus cargos antes de concurrir.',
      },
      {
        heading: 'Qué ocurre si hay deudas o desacuerdo',
        body: 'El contrato del BHU prevé que, por adeudos derivados de la ocupación, se entreguen al beneficiario los fondos que el depositante autorice expresamente. Si no hay acuerdo, el retiro se tramita ante el juzgado competente y se realiza con la orden judicial correspondiente. No alcanza con que una parte decida cuánto descontar. Pedí el detalle de lo reclamado y sus comprobantes, conservá tu documentación y consultá asesoramiento para tu caso; existen supuestos especiales, como un embargo, que requieren revisar las reglas aplicables. Los Centros de Mediación del Poder Judicial ofrecen una vía gratuita y voluntaria de diálogo: no son una mediación obligatoria ni sustituyen el trámite judicial que corresponda.',
      },
      {
        heading: 'Qué guardar para discutir daños o saldos',
        body: 'Guardá contrato, comprobantes de cada depósito, pagos y constancia de entrega de llaves. Documentá con inventario y fotos fechadas el estado al entrar y al salir. El Código Civil distingue el deterioro por tiempo y uso legítimo de los daños que correspondan al inquilino; no toda marca permite un descuento ni toda rotura queda exenta. Si el contrato no describe el estado inicial, el artículo 1827 establece una presunción de buena conservación, salvo prueba en contrario. La comparación documentada ayuda a discutir hechos concretos. Esta guía no fija un plazo universal de devolución ni resuelve la responsabilidad por un daño particular.',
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
        body: 'La garantía tradicional en Uruguay es que alguien con un inmueble responda por vos. El problema es que mucha gente no tiene a quién pedírselo, y esa traba deja a personas solventes sin poder alquilar. La buena noticia es que hoy existen varias alternativas legítimas para alquilar sin garante propietario. Cada una tiene un costo y un trade-off distinto: algunas te salen dinero, otras te piden adelantar meses y otras cambian las reglas del contrato. Conocerlas te da margen para negociar y no quedar rehén de la única condición que te ponga la inmobiliaria.',
      },
      {
        heading: 'Seguro de fianza',
        body: 'Es la vía más directa para muchos. Una aseguradora, como el Banco de Seguros del Estado o compañías privadas, garantiza al propietario a cambio de que vos pagues una prima. No necesitás garante ni ser funcionario público. Si la aseguradora termina pagando por vos, después te lo reclama, así que no es un cheque en blanco: es un seguro real. El costo depende del alquiler y de la cobertura, y hay diferencias entre compañías, por lo que conviene pedir varias cotizaciones. La contra es que la prima no la recuperás. La ventaja es rapidez y que le da al propietario una garantía formal y sólida.',
      },
      {
        heading: 'El régimen de arrendamiento sin garantía de la LUC',
        body: 'La Ley de Urgente Consideración creó un régimen específico de arrendamiento sin garantía para vivienda. Requiere un contrato escrito donde las dos partes declaren expresamente que se amparan a este régimen, que el destino sea casa habitación y que haya plazo y precio pactados. A cambio de no exigir garantía, la ley le da al propietario un proceso de desalojo más rápido si dejás de pagar. Para vos, la ventaja es entrar sin garante; la contraparte es que el margen ante un atraso es mucho más corto que en el régimen común. Si vas por esta vía, cumplí los pagos con rigor y entendé bien esos plazos antes de firmar.',
      },
      {
        heading: 'Adelanto de meses y depósito',
        body: 'Otra salida práctica es ofrecer adelantar varios meses de alquiler o dejar un depósito mayor como respaldo. A muchos propietarios les alcanza con eso, sobre todo entre particulares y sin inmobiliaria de por medio. La ventaja es que no pagás una prima a fondo perdido: es plata tuya que en buena parte se aplica a alquiler o se devuelve. La contra es evidente: necesitás capital disponible de entrada, y eso inmoviliza dinero. Si tenés ahorros y encontrás un propietario flexible, suele ser la opción más económica a la larga. Dejá siempre por escrito cuánto adelantás y a qué se imputa cada peso.',
      },
      {
        heading: 'ANDA y otras garantías institucionales',
        body: 'Si no tenés garante ni querés pagar un seguro, ANDA ofrece garantía de alquileres a sus asociados según ingresos y antigüedad, y funciona como respaldo formal ante el propietario. Requiere asociarse y pagar un costo, pero te habilita en inmobiliarias que exigen garantía institucional. Otra vía es la garantía estatal a través de la Contaduría General de la Nación: la pueden usar funcionarios públicos, pasivos del Estado y también empleados de empresas privadas inscriptas en el registro del servicio, y suele ser una opción muy accesible. Como los costos de ANDA y de la Contaduría cambian y son parecidos, compará las condiciones vigentes de cada una antes de decidir. La idea es que casi siempre hay una vía institucional que te sirve, según tu situación laboral.',
      },
      {
        heading: 'Cómo elegir y una aclaración',
        body: 'Sin capital para adelantar, lo más accesible suele ser un seguro de fianza, ANDA o la garantía de la Contaduría si calificás; con ahorros, el adelanto de meses te evita gastos a fondo perdido; el régimen sin garantía de la LUC te abre la puerta pero exige puntualidad absoluta. Pensá en tu flujo de dinero y en tu estabilidad de ingresos. Esta guía es información general; los costos, requisitos y condiciones cambian con el tiempo y entre entidades. Antes de firmar, pedí las condiciones vigentes a la aseguradora, a ANDA o a la Contaduría, y si vas por el régimen de la LUC, consultá a un escribano o abogado para entender bien qué estás firmando.',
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
        body: 'El alquiler de vivienda no se ajusta cuando el propietario quiere ni por el monto que se le ocurra. En Uruguay el reajuste se hace, por regla, una vez al año en la fecha aniversario del contrato, y siguiendo un índice objetivo pactado en el propio contrato: habitualmente el Índice de Precios al Consumo, la Unidad Indexada o la Unidad Reajustable. En el mercado libre el índice lo fijan las partes, e incluso puede pactarse en dólares o en otra unidad. Lo que manda es lo que figura en tu contrato. El propietario debe comunicarte el nuevo valor con antelación, según lo acordado. Un aumento fuera de fecha, sin aviso o por encima del índice pactado no es exigible. Y hay un coeficiente legal además del pactado: el Coeficiente de Reajuste de Alquileres del artículo 15 del Decreto-Ley 14.219, que publica el Poder Ejecutivo en el Diario Oficial, no el INE, en un decreto por mes.',
      },
      {
        heading: 'Reparaciones: quién paga qué',
        body: 'Como regla, las reparaciones importantes y estructurales corren por cuenta del propietario, porque hacen a que la vivienda siga siendo habitable: filtraciones graves, problemas del techo, instalaciones esenciales, humedades de fondo. El inquilino se hace cargo del mantenimiento menor y de los daños que provoque por mal uso. La lógica es simple: el propietario debe entregar y mantener una vivienda en condiciones de ser vivida, y vos debés cuidarla y no romperla. Cuando surge un problema estructural, avisá por escrito de forma fehaciente y dale plazo razonable para resolver. Documentar el reclamo es clave, porque descontar del alquiler no es algo que puedas hacer por tu cuenta y sin más: conviene encauzarlo por la vía correspondiente para que no se lea como falta de pago.',
      },
      {
        heading: 'Tu derecho a la privacidad',
        body: 'Mientras dure el contrato y pagues, la vivienda es tu hogar y el propietario no puede entrar cuando se le antoje. No tiene derecho a presentarse sin aviso, revisar la casa a su gusto ni ingresar sin tu consentimiento. Si necesita inspeccionar algo o mostrar la propiedad hacia el fin del contrato, debe coordinar con vos con anticipación razonable. Tampoco puede cambiar la cerradura, cortarte servicios ni sacarte cosas para presionarte: eso es ilegal, aunque le debas plata. El propietario recupera la posesión únicamente por las vías legales, nunca por mano propia.',
      },
      {
        heading: 'Desalojo: causas y proceso',
        body: 'El propietario no puede echarte por su cuenta: el desalojo es un proceso judicial con causa y plazos. Las causas típicas son la falta de pago, el vencimiento del plazo o el mal uso del inmueble. Los plazos dependen del régimen del contrato: en el común son más largos, mientras que en el régimen sin garantía de la LUC son marcadamente más cortos, tanto por vencimiento como por falta de pago. En todos los casos hay intimación y una resolución judicial antes de cualquier lanzamiento. Si te llega una intimación, no la ignores: consultá de inmediato con un abogado, porque los plazos corren y actuar a tiempo puede cambiar el resultado.',
      },
      {
        heading: 'Qué NO puede exigirte el propietario',
        body: 'No puede cobrarte aumentos por fuera del índice y la fecha pactados, ni pedirte dinero por conceptos no previstos en el contrato. No puede quedarse con el depósito sin justificar deudas o daños reales. No puede obligarte a pagar reparaciones estructurales que le corresponden, ni cobrarte por el desgaste normal de la vivienda. No puede cortarte servicios, cambiar la cerradura ni entrar sin permiso para presionarte. Tampoco puede cargarte impuestos que son suyos, como el IRPF sobre el alquiler que percibe, que lo paga el propietario ante la DGI. Si algo de esto pasa, dejá constancia por escrito.',
      },
      {
        heading: 'Información general, no asesoramiento',
        body: 'Los derechos concretos dependen del régimen de tu contrato y de sus cláusulas, así que esta guía es orientativa y no reemplaza el consejo profesional. Si enfrentás un desalojo, un aumento abusivo o un conflicto serio, consultá cuanto antes con un abogado o con una liga o asociación de inquilinos, que suelen dar asesoramiento accesible. El Índice de Precios del Consumo lo publica el Instituto Nacional de Estadística; el coeficiente legal de reajuste de alquileres lo fija un decreto del Poder Ejecutivo y se publica en el Diario Oficial. Guardá tu contrato, los recibos y toda comunicación fehaciente: son la base para hacer valer tus derechos.',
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
        body: 'Parece obvio, pero mucha gente firma sin leer y después reclama por algo que aceptó. El contrato es la ley entre vos y el propietario: manda por encima de lo que te dijeron de palabra. Prestá atención al plazo, al índice y la fecha de reajuste, a la penalidad por rescisión anticipada, al tipo de garantía y a quién paga cada gasto. Si algo no está claro o te prometieron algo que no figura, exigí que se escriba. Y si el contrato invoca el régimen de arrendamiento sin garantía de la LUC, entendé que eso implica plazos de desalojo más cortos. Nunca firmes lo que no entendés.',
      },
      {
        heading: 'El estado real del inmueble',
        body: 'Antes de firmar, recorré la vivienda con calma y probá lo que puedas: canillas, presión de agua, calefón, estufas, enchufes, aberturas, cerraduras, humedades y filtraciones. Fijate el estado de pisos, paredes y artefactos. Todo lo que esté deteriorado al entrar debe quedar registrado en un inventario con fotos fechadas y, si es posible, en un acta firmada por las dos partes. Ese registro es tu escudo: sin él, al irte te pueden imputar daños que ya existían. Revisar el inmueble también te dice qué reparaciones estructurales pendientes deberías exigir que el propietario resuelva antes o durante el contrato.',
      },
      {
        heading: 'Gastos comunes y servicios: quién paga qué',
        body: 'Dejá clarísimo por escrito quién paga los gastos comunes en un edificio, y si el monto que te dicen incluye o no reservas y gastos extraordinarios. Las mejoras estructurales del edificio suelen ser cargo del propietario, no del inquilino. Confirmá también cómo quedan UTE, OSE, gas, internet y la contribución inmobiliaria o municipal. Como regla general, los consumos que hacés vos los pagás vos, mientras que los impuestos de la propiedad y el IRPF sobre el alquiler son del propietario. Un contrato que mezcla todo sin detallar es una fuente segura de conflictos. Pedí que cada concepto quede especificado con nombre y responsable.',
      },
      {
        heading: 'Plazo, reajuste y salida',
        body: 'Confirmá el plazo del contrato y desde cuándo podés rescindir sin penalidad, con cuánto preaviso y qué indemnización se pacta si te vas antes. Revisá el índice de reajuste que se pacta —habitualmente el IPC del INE, la Unidad Indexada (UI) o la Unidad Reajustable (UR)—, la periodicidad (por regla, anual en el aniversario) y el aviso previo del nuevo valor. Estos tres puntos definen cuánto vas a pagar en el tiempo y qué flexibilidad tenés para irte. Un preaviso muy largo o una penalidad muy alta pueden atarte a un lugar que quizás quieras dejar. Negociá estas cláusulas antes de firmar, no después: después ya no se cambian.',
      },
      {
        heading: 'Garantía y depósito',
        body: 'Verificá qué garantía acepta el propietario (Contaduría, ANDA, seguro de fianza, garantía de propietario o depósito) y elegí la que menos te cueste según tu situación. Si dejás depósito, que el contrato diga cuánto es, en qué concepto y bajo qué condiciones se devuelve. Chequeá que el propietario o su representante estén habilitados para alquilar el inmueble y que no haya un tercero con derechos sobre la propiedad. Confirmá también con quién firmás: si es una inmobiliaria, quién administra y a quién le pagás. Estos detalles evitan sorpresas y te aseguran que estás firmando con quien corresponde.',
      },
      {
        heading: 'Información general, no asesoramiento',
        body: 'Esta guía es un checklist orientativo; cada contrato es distinto y conviene revisarlo con cabeza fría. No sustituye el consejo de un profesional. Si el alquiler es de monto importante, si el contrato tiene cláusulas que no entendés o si te ofrecen el régimen sin garantía de la LUC, consultá con un escribano o abogado antes de firmar: es una inversión chica frente a un problema grande. Guardá copia firmada del contrato, del inventario de entrada y de todos los recibos desde el primer día.',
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
        body: 'El alquiler temporario, típico de la temporada o de plataformas como Airbnb, es jurídicamente distinto del alquiler de vivienda permanente. No es tu hogar estable: es una estadía corta, con fines de turismo o transitorios, por días o semanas. Por eso no se rige por el régimen protector del inquilino de vivienda (plazos largos, topes de reajuste, procesos de desalojo especiales), sino por lo que las partes pacten para esa estadía puntual. Esta diferencia importa mucho: como huésped no tenés la misma protección que un inquilino de vivienda, y como anfitrión no podés usar el temporario para esquivar los derechos de quien en realidad vive ahí de forma permanente.',
      },
      {
        heading: 'Obligaciones tributarias del anfitrión',
        body: 'Si alquilás, incluso por temporada, generás renta y eso tributa. En general el propietario paga IRPF sobre el arrendamiento como rendimiento de capital inmobiliario: la tasa suele estar en el entorno del 12% sobre el ingreso computable, con anticipos mensuales del orden del 10,5% cuando no hay agente de retención. Son valores que conviene chequear vigentes en la DGI, porque dependen de tu caso. El arrendamiento de inmuebles, en general, no lleva IVA, y en lugar de factura con IVA se emiten recibos de arrendamiento. Pero el alquiler temporario con servicios de tipo hotelero o de corta estadía puede tener un tratamiento tributario distinto y más complejo. Verificá tu situación puntual en la DGI, porque cambia según el destino, la duración y los servicios que prestes.',
      },
      {
        heading: 'Registro y reglas locales',
        body: 'Desde el 23 de diciembre de 2026 hay una regla nacional. El Decreto 338/026, que reglamenta la Ley 20.352, obliga a inscribirse en el Ministerio de Turismo a quien cobra por estadías de hasta 120 días y da al menos un servicio adicional: ropa de cama, limpieza durante la estadía, recepción, comidas o traslados. Limpiar antes y después y entregar la llave no cuentan. Quien ya alquilaba ese día tiene hasta el 21 de junio de 2027; quien empieza después se inscribe antes de recibir al primer huésped. El número va en todos los avisos. Aparte está tu edificio: muchos reglamentos de copropiedad restringen el uso tipo Airbnb, y el Ministerio puede pedirte el reglamento o una autorización de la asamblea. Consultá además en tu intendencia si hay alguna exigencia local.',
        links: [
          {
            to: '/registro-alquiler-turistico-uruguay',
            label: 'Mirá si te toca registrarte y cómo es el trámite',
          },
        ],
      },
      {
        heading: 'Riesgos para el anfitrión',
        body: 'Como anfitrión, tus riesgos van más allá de los impuestos. Está el desgaste y los posibles daños a la propiedad, la responsabilidad si un huésped se accidenta, los conflictos con vecinos por ruido o movimiento, y la posibilidad de que alguien se quede más de lo pactado. Si prestás la vivienda a largo plazo bajo apariencia de temporario para evitar las protecciones del inquilino, además podés terminar en un problema legal si se prueba que en los hechos era vivienda permanente. Conviene tener contrato escrito de cada estadía, reglas claras, un seguro adecuado y cumplir en regla con la DGI y con las normas locales.',
      },
      {
        heading: 'Riesgos para el huésped o inquilino',
        body: 'Del lado de quien alquila temporario, la protección es menor que en un alquiler de vivienda. No tenés la estabilidad ni las garantías del régimen de inquilinos: la relación se rige por lo pactado para esa estadía corta. Por eso importa reservar por canales serios, tener por escrito precio, fechas, qué incluye y la política de cancelación, y desconfiar de pedidos de pago total por fuera de la plataforma o sin comprobante. Verificá que la publicación sea real antes de transferir dinero, porque las estafas con alquileres temporarios inexistentes son frecuentes, sobre todo en temporada. Si algo suena demasiado barato o te apuran, frená y confirmá.',
      },
      {
        heading: 'Información general, no asesoramiento',
        body: 'El tratamiento tributario y legal del alquiler temporario depende de detalles concretos: destino, duración, servicios prestados, departamento y reglamento del edificio. Esta guía es información general y no reemplaza el consejo profesional. Antes de operar como anfitrión, consultá con un contador para tu situación ante la DGI y revisá las reglas de tu intendencia y de tu edificio. Para contratos y responsabilidades, un abogado o escribano puede orientarte. La fuente oficial en materia impositiva es la DGI, y conviene chequear ahí las tasas y condiciones vigentes antes de decidir.',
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
        body: 'El error más común es presupuestar solo el precio de la propiedad. En Uruguay, además del valor de compra tenés que sumar los honorarios del escribano (que suelen rondar el 3% del valor como cifra de referencia, a los que se agregan el aporte a la Caja Notarial y el IVA; los aranceles no son obligatorios y varían, así que confirmá el número con tu escribano), el ITP a cargo del comprador (una tasa del 2% que fija la DGI y que se calcula sobre el valor real de Catastro, no sobre el precio pactado; verificá la tasa vigente), más aportes, montepío notarial y certificados. Si comprás con crédito, agregá los costos del banco: tasación, gastos de otorgamiento y a veces seguros. Como referencia práctica, conviene reservar aproximadamente entre un 5% y un 8% adicional al precio para cubrir todos estos gastos. Presupuestar de menos es la causa número uno de operaciones que se caen sobre la firma.',
      },
      {
        heading: 'El ahorro previo y la capacidad de pago',
        body: 'Antes de mirar propiedades, definí cuánto podés poner de tu bolsillo y cuánto necesitás financiar. Los bancos y el BHU rara vez prestan el 100%: según el caso suelen financiar hasta un 80% o 90% del valor (en algunos programas puede ser mayor), así que necesitás un pozo inicial. Además, la cuota del crédito no debería superar aproximadamente el 25% al 30% de tu ingreso familiar neto, que es el orden de tope que suelen exigir, aunque varía según el banco y el programa (el BHU maneja topes de ese estilo y hasta algo más en ciertos casos), así que confirmá las condiciones vigentes. Tené en cuenta que la mayoría de los créditos de vivienda se otorgan en Unidades Indexadas (UI), atadas a la inflación, por lo que la cuota en pesos sube todos los años aunque en UI sea estable.',
      },
      {
        heading: 'Elegir y verificar antes de comprometerte',
        body: 'Cuando encontrás algo que te gusta, no te apures con la emoción. Pedí el número de padrón y verificá con un escribano que el título esté limpio, que no haya deudas de contribución inmobiliaria, tributos domiciliarios ni gastos comunes atrasados, y que quien vende sea realmente el titular. Revisá el estado edilicio, humedades, instalación eléctrica y sanitaria, y si el inmueble está regularizado ante la intendencia (planos aprobados, sin construcciones no declaradas). En propiedad horizontal, pedí el reglamento de copropiedad y el estado de deudas del edificio. Esta etapa de estudio de título la coordina el escribano y es lo que te protege.',
      },
      {
        heading: 'Reserva, seña y promesa de compraventa',
        body: 'El circuito habitual es: primero una reserva (una suma pequeña para sacar la propiedad del mercado mientras se estudia el título), después la promesa o boleto de compraventa con la seña, y finalmente la escritura. La promesa es el contrato serio que fija precio, plazos y condiciones, y conviene inscribirla en el Registro para quedar protegido frente a terceros. Nunca entregues una seña importante sin una promesa firmada ante escribano: pagar plata contra un simple recibo, sin contrato ni estudio de título, es donde más gente se quema. La seña compromete a ambas partes.',
      },
      {
        heading: 'Escritura, mudanza y después',
        body: 'El día de la escritura, el escribano lee y firma la compraventa, se paga el saldo del precio y los impuestos, y con esa firma pasás a ser propietario. El escribano inscribe la escritura en el Registro de la Propiedad, paso que consolida tu titularidad y te protege frente a terceros. Guardá copia de todo. Después de la mudanza, poné los servicios a tu nombre (UTE, OSE, gas), avisá a la intendencia el cambio de titularidad para la contribución, y si vivís en propiedad horizontal, registrate ante la administración del edificio. Recién cuando la inscripción registral está completa podés dormir tranquilo.',
      },
      {
        heading: 'Esto es orientación general',
        body: 'Esta guía explica cómo funciona el proceso y no sustituye asesoramiento profesional. La compraventa de inmuebles en Uruguay pasa obligatoriamente por escribano público, y él es quien estudia el título, calcula impuestos y te protege legalmente. Para los números exactos de tu caso (ITP, honorarios, aportes) consultá directamente al escribano y a la DGI, y para las condiciones de crédito, al BHU o al banco. Los valores de referencia cambian todos los años; verificá siempre las cifras vigentes con la fuente oficial antes de firmar.',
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
        body: 'Un crédito hipotecario financia la compra de una vivienda dejando esa misma vivienda como garantía: si dejás de pagar, el acreedor puede ejecutar la hipoteca. En Uruguay prestan para comprar el BHU, que es el banco público especializado, y cinco bancos privados: Itaú, Santander, BBVA, Scotiabank y BTG Pactual, que se quedó con la operación uruguaya de HSBC y hoy publica esas condiciones bajo su propia cartilla. La Agencia Nacional de Vivienda no presta plata: administra el Fondo de Garantía de Créditos Hipotecarios, una garantía del Estado que se monta sobre el préstamo de un banco adherido. Y hay una ausencia que sorprende. El BROU no da crédito hipotecario de compra: su propia página dice que el BHU es el único banco público habilitado a otorgar préstamos hipotecarios, y lo que ofrece a sus clientes es una bonificación en el costo de solicitar ese crédito en el BHU.',
      },
      {
        heading: 'La moneda es la decisión, antes que la tasa',
        body: 'Mirá primero en qué unidad queda la deuda. El BHU presta sólo en Unidades Indexadas; los cinco privados ofrecen UI o dólares. La UI se reajusta por el Índice de Precios al Consumo, así que tu cuota medida en pesos sube con la inflación aunque tu sueldo quede quieto. La Unidad Reajustable es otra cosa: sigue el Índice Medio de Salarios, y por eso los créditos viejos en UR no se comparan con los que se firman hoy. En dólares no hay ajuste por inflación, pero si cobrás en pesos asumís la devaluación entera, y en las cartillas relevadas la tasa en dólares está dos o tres puntos por encima de la misma línea en UI. No horneamos acá el valor de la unidad porque cambia todos los meses: mirá cuánto vale hoy en el conversor de Unidad Indexada y pasá tu cuota a pesos con la cifra del día.',
        links: [
          { label: 'Conversor de Unidad Indexada', to: '/herramientas/conversor-unidad-indexada' },
          { label: 'Valor de la UI hoy', to: '/indicadores/unidad-indexada' },
          { label: 'Valor de la UR hoy', to: '/indicadores/unidad-reajustable' },
        ],
      },
      {
        heading: 'Lo que publica cada prestamista',
        body: 'La tabla junta lo que cada uno publica hoy en su sitio o en su cartilla oficial, que es el documento que rige el contrato y no siempre coincide con el titular de la landing. Leéla sabiendo qué estás comparando. Las tasas son efectivas anuales sobre la unidad del crédito, casi todas son "desde" y dependen del plazo, del monto y de que tengas el paquete o el sueldo en el banco. El porcentaje que financian se mide contra el valor de compraventa o el de tasación según la institución, no contra lo que vos pagaste. Y la cuota máxima sobre el ingreso es el filtro que más gente deja afuera: es el techo que el banco acepta, no una recomendación de cuánto conviene comprometer. Ninguna fila es una oferta: son condiciones publicadas, que se confirman recién con una solicitud.',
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
        body: 'El BHU presta en UI hasta 25 años para comprar o construir y 20 para reformar, con una cuota de hasta el 25 % del ingreso disponible para empleados y jubilados, 30 % si aceptás el débito de haberes y 20 % si vivís de otros ingresos. Su línea "Préstamo Soñado" arranca en 4,50 % de tasa efectiva anual y publica financiación de hasta el 100 % del valor de la vivienda. Pide 18 años cumplidos, no superar los 70 al terminar el préstamo y antigüedad laboral de 6 meses en el Estado o 2 años en el sector privado. El Fondo de Garantía de Créditos Hipotecarios, que administra la ANV, es la vía para llegar al 95 % con un ahorro previo del 5 %: exige que el ingreso líquido del núcleo no supere las 100 UR y que la cuota quede por debajo del 35 %. La lista de bancos adheridos que publica la ANV nombra a BBVA, BHU, HSBC, Santander y Scotiabank, y no incluye ni al BROU ni a Itaú, sin explicación pública.',
      },
      {
        heading: 'Itaú, Santander y BBVA',
        body: 'Itaú presta en UI a 30 años, desde 3,75 % con el paquete Personal Bank o Full, financia hasta el 80 % del valor de mercado según la zona y pide un ingreso familiar mínimo de UI 10.000 con la cuota topeada en el 35 %. Santander llega también a 30 años en UI, pero sólo para nómina, Select, profesionales universitarios y empleados públicos: al público general le publica 20 años. Su cartilla marca 4,00 % hasta 10 años y 4,75 % de 11 a 30, financia hasta el 85 % del valor de compraventa, 80 % al público general, y admite 35 % de cuota en UI contra 20 % en dólares. BBVA topea en 25 años y 300 cuotas: desde USD 100.000 publica 3,75 % en UI y 6,50 % en dólares, financia el 80 % y sube al 90 % en propiedades de más de USD 150.000, con ingreso mínimo de $ 30.000 del titular y cuota del 30 % en UI.',
      },
      {
        heading: 'Scotiabank y BTG Pactual, el que era HSBC',
        body: 'La cartilla vigente de Scotiabank publica 4,50 % y 4,65 % de tasa efectiva anual según el segmento, a 25 años, con hasta 90 % de financiación en primera vivienda y 75 % en la segunda, e ingresos líquidos mínimos desde $ 50.000 en la línea en UI. Su página comercial anuncia al mismo tiempo "desde 3,80 %" con sueldo domiciliado: son dos cifras distintas del mismo banco y acá publicamos la de la cartilla, porque es el documento que rige el contrato. Pedila fechada antes de comparar. BTG Pactual continúa el producto que vendía HSBC y publica 3,75 % en UI de USD 99.999 a 500.000 a 25 años, 4,75 % entre USD 30.000 y 99.999; en dólares topea en 20 años, a 5,75 % fijo. Financia hasta el 90 % de la primera vivienda, baja al 80 % por encima de USD 150.000 y pide $ 60.000 nominales de ingreso del núcleo. Su cartilla se declara operativa del Fondo de Garantía, pero la ANV todavía lista a HSBC y no a BTG Pactual.',
      },
      {
        heading: 'Lo que no entra en la cuota',
        body: 'La cuota no es todo lo que pagás. El Impuesto a las Transmisiones Patrimoniales es del 2 % para el comprador y 2 % para el vendedor, y la DGI lo calcula sobre el valor real que fija Catastro, actualizado por el IPC, no sobre el precio que pactaste. La escrituración completa, con honorario del escribano, aporte a la Caja Notarial, certificados y timbres, se cita en torno al 3 % a 5 % del precio: es una referencia de mercado, no un arancel oficial, así que pedile al escribano una liquidación por escrito. Después vienen los costos del propio crédito: la tasación, que el banco cobra antes de aprobar; el seguro de vida sobre el saldo deudor y el de incendio, obligatorios en todos los bancos relevados; los gastos de otorgamiento y estudio, y un cargo mensual sobre el saldo fijado por el BCU que no aparece en ningún aviso. Si comprás en propiedad horizontal, sumá los gastos comunes.',
        links: [{ label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' }],
      },
      {
        heading: 'Cuánto tenés que ganar',
        body: 'No hay una regla única, ni siquiera dentro del mismo banco. La banda publicada va del 20 % al 35 % del ingreso: el BHU admite 25 % para empleados y jubilados, 30 % con débito de haberes y 20 % para otros ingresos; Itaú, Santander en UI y BTG Pactual llegan al 35 %; BBVA se queda en 30 % en UI y baja al 15 % en dólares; Santander corta en 20 % cuando el crédito es en dólares. A eso se suma un piso de ingreso: UI 10.000 de ingreso familiar en Itaú y en Santander, $ 30.000 del titular en BBVA, desde $ 50.000 líquidos en Scotiabank y $ 60.000 nominales del núcleo en BTG Pactual. El Fondo de Garantía va al revés y pone un techo: si el ingreso líquido del núcleo pasa las 100 UR, quedás afuera. Para llegar al piso podés sumar el ingreso del cónyuge o de un codeudor.',
      },
      {
        heading: 'Qué preguntar antes de firmar',
        body: 'Pedí la cartilla vigente con fecha, no la landing: en Scotiabank y en Santander el titular comercial y el documento oficial no dicen lo mismo. Pedí la tasa efectiva anual con todos los cargos adentro y la tabla de amortización completa, porque dos créditos con la misma tasa terminan costando distinto según los seguros y las comisiones. Preguntá tres cosas que casi nunca están en el aviso: cuánto cuesta cancelar antes de tiempo, si la comisión de apertura se suma al capital financiado y por lo tanto paga intereses, y si el IVA sobre los intereses está exonerado en tu moneda y destino. Confirmá los topes de precio del Fondo de Garantía, que la ANV republica todos los meses. Tomá todo esto como orientación: son condiciones publicadas al 16 de setiembre de 2026, cambian sin aviso y la cifra que manda es la que el banco te dé por escrito.',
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
        body: 'Escriturar una vivienda en Uruguay tiene un paquete de gastos que se suman al precio de compra y que hay que tener juntados el día de la firma. Los principales son los honorarios del escribano, el Impuesto a las Transmisiones Patrimoniales (ITP), los aportes y montepío notarial, y una serie de certificados y trámites registrales. Como referencia práctica y orientativa, el comprador suele destinar del orden de un 5% a un 8% del precio a estos gastos, aunque el porcentaje varía bastante según el valor real de la propiedad, el escribano y si comprás financiado. Verificá el desglose vigente pidiéndole al escribano una liquidación por escrito: estimarlo mal es lo que hace que muchas operaciones se traben sobre la fecha.',
      },
      {
        heading: 'Honorarios del escribano',
        body: 'En Uruguay la compraventa la hace un escribano público, que estudia el título, redacta la escritura, retiene y paga los impuestos e inscribe la operación en el Registro. Sus honorarios son habitualmente cercanos al 3%, calculado sobre el mayor valor entre el precio y el valor real actualizado del bien, más IVA y el aporte a la Caja Notarial. El arancel es referencial y puede negociarse. Normalmente el comprador designa y paga a su escribano. Si comprás con crédito, muchas veces el banco o el BHU exige su propio escribano para la hipoteca, lo que puede sumar un honorario adicional por esa escritura. Pedí presupuesto por escrito antes de avanzar, discriminando honorario, IVA e impuestos.',
      },
      {
        heading: 'El ITP: comprador y vendedor',
        body: 'El Impuesto a las Transmisiones Patrimoniales grava la transferencia del inmueble. Según la DGI, se aplica un 2% al comprador y un 2% al vendedor, calculado no sobre el precio de venta sino sobre el valor real que fija la Dirección Nacional de Catastro para esa propiedad, valor que se actualiza por el Índice de Precios al Consumo (IPC). Es decir, cada parte paga su 2%. El escribano actúa como agente de retención: cobra el ITP en la escritura y lo vuelca a la DGI. Como se calcula sobre el valor catastral, que suele ser menor al de mercado, conviene pedir la cédula catastral para estimar el monto con anticipación.',
      },
      {
        heading: 'Aportes, montepío y certificados',
        body: 'Además del honorario y el ITP hay costos menores pero que suman. El montepío es el aporte a la Caja Notarial, que se liquida en función del honorario notarial y, por lo tanto, escala con la operación. Hay que gestionar y pagar diversos certificados y trámites: información registral (que confirma titularidad y ausencia de embargos o hipotecas), certificados de estar al día con tributos, aportes de BPS cuando corresponde y, en propiedad horizontal, la constancia de deudas de gastos comunes. Cada certificado tiene un pequeño costo. El escribano los solicita como parte del estudio de título, y el detalle final aparece en su liquidación de gastos.',
      },
      {
        heading: 'Cómo estimar tu total',
        body: 'Para hacerte una idea antes de firmar, pedí al escribano una liquidación estimada que discrimine: honorarios más IVA y aporte a la Caja Notarial, ITP del comprador sobre el valor catastral, montepío y certificados. Sumá aparte, si comprás financiado, los gastos del crédito y de la escritura de hipoteca. Trabajá con el valor real de Catastro para el ITP, no con el precio de venta, porque suelen diferir. Tené la plata de los gastos disponible y líquida para el día de la escritura, separada del dinero del precio. Un buen escribano te da este desglose sin problema.',
      },
      {
        heading: 'Esto es orientación general',
        body: 'Los porcentajes de honorarios, los valores catastrales y los costos de certificados cambian, y cada operación es distinta. Esta guía describe qué gastos existen y cómo se calculan, pero los números exactos de tu caso los da el escribano público, que es quien liquida y paga estos tributos. Para el ITP y su base imponible, la fuente oficial es la DGI; para los aportes, el BPS y la Caja Notarial. Verificá siempre las cifras vigentes antes de comprometerte y no firmes sin una liquidación de gastos detallada por escrito.',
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
        body: 'El BHU, Banco Hipotecario del Uruguay, es un banco estatal especializado en el financiamiento de la vivienda. A diferencia de un banco comercial que ofrece muchos productos, el BHU está enfocado en ayudar a la gente a comprar, construir o refaccionar su casa, principalmente a través de créditos hipotecarios y de planes de ahorro previo. Históricamente cumplió un rol central en el acceso a la vivienda en Uruguay. Hoy sus créditos suelen otorgarse en Unidades Indexadas (UI), atadas a la inflación, o en pesos. Tené en cuenta que muchos créditos más antiguos están en Unidades Reajustables (UR), que en vez de ajustar por inflación se ajustan por el índice medio de salarios, así que conviene mirar bien en qué unidad queda tu préstamo. Sus condiciones están pensadas para hogares de ingresos medios y para quienes compran su primera vivienda.',
      },
      {
        heading: 'El ahorro previo: Yo Ahorro',
        body: 'Una de las herramientas típicas del BHU es el ahorro previo, con planes como Yo Ahorro. La lógica es simple: ahorrás de forma sistemática durante un período para formar el pozo inicial que necesitás, y ese comportamiento de ahorro te habilita y te da mejores condiciones al momento de pedir el crédito. Es una manera ordenada de juntar la parte que el crédito no financia, porque el banco rara vez presta el 100% del valor. Si estás pensando en comprar en algunos años, empezar un plan de ahorro previo temprano te posiciona mejor para calificar cuando llegue el momento.',
      },
      {
        heading: 'Las líneas de crédito para vivienda',
        body: 'El BHU ofrece créditos para comprar vivienda nueva o usada, y también para construir o refaccionar. Como en cualquier hipotecario, evalúan tu capacidad de pago con la relación cuota-ingreso: según los criterios del BHU, la cuota suele ubicarse en el entorno del 25% al 30% del ingreso líquido disponible, pero verificá el porcentaje vigente directamente en el banco. También pesan tu antigüedad laboral y tus antecedentes crediticios. Financian un porcentaje del valor, no la totalidad, así que necesitás ahorro previo. Al estar el crédito en UI, la cuota en pesos sube con la inflación aunque en UI sea fija. Los montos, tasas y topes varían, por lo que hay que confirmarlos con el banco.',
      },
      {
        heading: 'BHU y ANV: no son lo mismo',
        body: 'Es común confundir el BHU con la ANV. La Agencia Nacional de Vivienda (ANV) es un organismo distinto: administra carteras de créditos, ejecuta programas de vivienda del Ministerio de Vivienda (MVOT, que es el organismo rector de la política habitacional) y brinda servicios vinculados, mientras que el BHU es el banco que otorga los créditos y capta el ahorro. En la práctica trabajan de forma complementaria dentro del sistema público de vivienda. Para vos como comprador, lo relevante es que el crédito hipotecario y los planes de ahorro los tramitás con el BHU, y que ciertos programas o gestiones específicas pueden pasar por la ANV. Ante la duda, consultá cuál corresponde a tu trámite.',
      },
      {
        heading: 'Para quién conviene',
        body: 'El BHU suele ser una buena opción para quien compra su primera vivienda, tiene ingresos medios y busca condiciones estables pensadas para vivienda, más que para quien necesita un producto financiero flexible o comprar en dólares. Su fuerte es el crédito en UI de largo plazo y el ahorro previo. Aun así, no lo tomes como única alternativa: compará contra el BROU y los bancos privados en tasa, moneda, plazo y porcentaje financiado, porque según tu perfil e ingreso otra institución puede resultarte mejor. Pedí en cada una una simulación con la cuota y el costo total.',
      },
      {
        heading: 'Esto es orientación general',
        body: 'Esta guía explica el rol del BHU de forma general y no sustituye la información oficial. Las líneas de crédito, planes de ahorro, tasas, montos y requisitos cambian con el tiempo: consultá las condiciones vigentes directamente en el BHU y, para trámites de programas de vivienda, en la ANV o el Ministerio de Vivienda (MVOT). Antes de decidirte por una institución, compará opciones y evaluá con un asesor si la cuota es sostenible en el largo plazo, considerando que en UI la cuota en pesos crece con la inflación año a año.',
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
        body: 'Con el número de padrón se averigua casi todo, y se averigua antes de pagar una seña. En este orden: qué categoría de suelo tiene, si la intendencia deja construir lo que querés, si se inunda, qué servicios pasan por el frente, quién es el dueño según el Registro y qué debe el padrón. Un lote urbano con agua, luz y título es el caso simple. Un pedazo de campo dividido «en lotes» sin autorización es el caso a evitar: la ley declara nulos ese fraccionamiento y sus ventas.',
        links: [{ label: 'Terrenos en venta en Uruguay', to: '/terrenos-en-venta-uruguay' }],
      },
      {
        heading: 'Urbano, suburbano o rural: lo primero que hay que saber',
        body: 'La Ley 18.308 pone cada padrón en una categoría de suelo, y la define el plan de cada intendencia, no el aviso. El suelo rural queda excluido por definición de todo fraccionamiento con propósito residencial: por eso «rural» casi siempre quiere decir que no hay un solar chico para una casa. En suelo rural productivo el productor y su personal pueden tener su vivienda, pero se prohíben las construcciones que generen necesidad de servicios urbanos. Un campo «con potencial urbano» sigue bajo las reglas de la categoría que tiene hoy hasta que se apruebe su programa de actuación.',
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
        body: 'Son los pisos de la ley nacional para crear un lote nuevo; cada departamento puede pedir más. Catastro no inscribe un plano que no los cumpla. Si te ofrecen 1.000 m² «a separar» de un padrón rural, ese lote no se puede crear mientras el suelo sea rural. Esa ley no fija un frente para todo el país: el frente, los retiros y cuánto se puede ocupar los dice cada intendencia. Vender lotes sin la autorización departamental trae la nulidad absoluta del fraccionamiento y de las ventas posteriores, y una multa de 50 a 50.000 UR.',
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
        body: 'Pedile al vendedor el número de padrón, el departamento y la localidad catastral. Si no te lo quiere dar, no hay nada que verificar y tampoco nada que señar. La cédula catastral dice superficie y valor catastral, pero no dice qué se puede construir: eso lo contesta la intendencia. Cada una le pone un nombre distinto: información de padrón, certificado de afectaciones o viabilidad de uso. Pedila por escrito y para tu proyecto: categoría de suelo, uso, ocupación, retiros, altura, inundación y obras previstas.',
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
        body: 'La Ley 10.723 prohíbe crear lotes en terrenos inundables, o a menos de 50 centímetros por encima de la creciente más alta conocida. Los planes para suelo urbano y suburbano deben traer un mapa de riesgo. Donde no lo hay, la Dirección Nacional de Aguas define la zona inundable, y en la que se inunda con un período de retorno menor a cien años no se admite el uso residencial permanente. Un lote anterior a esas reglas puede seguir en venta. Que una ciudad no tenga mapa no quiere decir que no se inunde: preguntá en la intendencia por ese padrón y a los vecinos hasta dónde llegó el agua.',
      },
      {
        heading: 'Cerca del mar o del río: dos franjas distintas',
        body: 'La faja de defensa de costas del Código de Aguas llega hasta 250 metros tierra adentro en el océano, el Río de la Plata, el río Uruguay y la laguna Merín; se acorta si antes hay una ruta nacional o una rambla pavimentada. El terreno puede ser privado, pero modificar su configuración natural necesita autorización previa del ministerio. La otra franja es de 150 metros: en un fraccionamiento nuevo sobre la costa pasa al dominio público. Y en los fraccionamientos costeros aprobados antes de la ley de 2008 que siguen sin infraestructura y casi sin casas, sólo se edifica con un plan especial. Un lote a una cuadra de la playa puede tener dueño y título, y aun así no tener permiso posible hoy.',
      },
      {
        heading: 'Qué quiere decir «con servicios»',
        body: '«Con servicios» puede ser que la red pasa por el frente, o sólo que hay red en la zona. Si pasa por el frente, pagás la conexión. Si no llega, hace falta extender la red, y OSE la amplía sólo en suelo urbano o suburbano. Donde hay saneamiento frente al predio, conectarse es obligatorio. En UTE la conexión nueva puede sumar tasa de conexión, garantía y un cargo por expansión de red: pedí el presupuesto con el padrón antes de firmar. Mirá también que se entre por una calle pública y no por el campo de un vecino.',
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
        body: 'Con título, un escribano estudia la cadena de dueños y el Registro muestra hipotecas, embargos y promesas. En una cesión de derechos posesorios comprás el lugar de quien ocupa, no la propiedad: el dueño del Registro puede ser otro. Por eso su precio no se compara con el de un lote con título. «Vendo derechos», «sin escritura» o «se firma cesión» son avisos de lo mismo. El plano de mensura es la otra mitad: un agrimensor marca los límites, la superficie real y si el vecino está adentro. Preguntales a los dos por las servidumbres, como el paso de un vecino o una línea de luz.',
        links: [{ label: 'Comprar una posesión', to: '/guias/derechos-posesorios-uruguay' }],
      },
      {
        heading: 'La promesa, sobre todo si pagás en cuotas',
        body: 'Hay terrenos que el dueño vende financiados: firmás una promesa, pagás cuotas y escriturás al final. Hasta la escritura el dueño sigue siendo otro. Lo que te protege es inscribir la promesa en el Registro: desde ese momento tu derecho vale frente a una venta o un gravamen posterior, y al terminar de pagar podés exigir la escritura. Preguntá qué pasa si te atrasás, en qué moneda y con qué ajuste van las cuotas, y quién paga la contribución mientras tanto. Un boleto privado sin inscribir no te da eso.',
        links: [{ label: 'Promesa de compraventa', to: '/guias/promesa-de-compraventa-uruguay' }],
      },
      {
        heading: 'Padrón compartido, propiedad horizontal y barrio privado',
        body: 'Preguntá si comprás un padrón entero, una unidad o una parte. En una urbanización en propiedad horizontal cada lote es una unidad de un padrón matriz, las calles y los espacios comunes son de todos, hay gastos comunes y el lote no se vuelve a dividir. Sólo se permite en suelo urbano o suburbano. Comprar «el 10 %» de un padrón es otra cosa: quedás como dueño en común de todo el predio con los demás, no de un lote propio, aunque te muestren un croquis con tu pedazo marcado. Pedí el reglamento, las últimas actas y la deuda de gastos comunes.',
      },
      {
        heading: 'Los impuestos: al comprar y todos los años',
        body: 'Al comprar pagás el Impuesto a las Trasmisiones Patrimoniales (ITP), y también lo pagan una promesa y una cesión de posesión. Después el terreno paga aunque esté vacío. El impuesto a los baldíos es departamental, así que cada intendencia decide a quién alcanza: Paysandú lo cobra a los terrenos urbanos sin construir, Colonia pide el 10 % del valor cada año (hasta 30 % en algunas avenidas y ramblas) y Maldonado exonera, a pedido, terrenos parquizados de zonas balnearias. Sumá escribano y, si hay, inmobiliaria. Y antes de firmar, que el vendedor muestre los certificados al día: el estudio de deudas va antes de la seña.',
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
          { label: 'Impuesto de Primaria', to: '/impuesto-de-primaria-uruguay' },
          { label: 'Costos de escrituración', to: '/guias/costos-de-escrituracion-uruguay' },
        ],
      },
      {
        heading: 'El permiso para construir y las casas prefabricadas',
        body: 'Construir en cualquier parte del país está condicionado a una autorización previa; la excepción es la vivienda del productor rural y las construcciones del campo. La ley habla de construir y no distingue materiales: una casa prefabricada, un contenedor o un kit de madera necesitan que preguntes el permiso igual que una de ladrillo. Que el fabricante diga «no lleva permiso» no te cubre: la intendencia puede parar la obra y demolerla a tu costo. En Maldonado, por ejemplo, el trámite lleva la firma de un técnico; Canelones tiene un permiso de vivienda económica con planos de la propia intendencia desde 8 UR. La obra además paga aportes al BPS, a cargo del dueño del terreno: la contribución unificada es 71,8 % de la mano de obra.',
      },
      {
        heading: 'Si la idea es construir para alquilar',
        body: 'Hacé la cuenta con el terreno, la compra, los servicios, el proyecto, el permiso, la obra, los aportes y lo que falta para que alguien viva ahí. No hay un costo oficial de construcción por m²: pedí presupuestos. La autoconstrucción del BPS es para quien va a vivir en la casa y su familia; si la obra es para alquilar, no la des por hecha. Separá alquiler anual y temporada: son dos ingresos alternativos y no se suman. Un alquiler turístico tiene registro propio. Y verificá que el uso esté permitido en ese padrón antes de contar una sola noche.',
        links: [
          { label: 'Alquiler de temporada', to: '/alquiler-de-temporada-uruguay' },
          { label: 'Registro de alquiler turístico', to: '/registro-alquiler-turistico-uruguay' },
        ],
      },
      {
        heading: 'Qué dice y qué no dice el precio por m²',
        body: 'Sirve para comparar lotes parecidos: misma zona, mismo tamaño, misma categoría de suelo. No sirve para comparar un solar de 300 m² con uno de 2.000, porque los grandes suelen pedir menos por metro, ni un lote con título con una posesión. Tampoco dice cuánto se pagó: los avisos muestran lo que se pide. Un precio muy por debajo de la zona es una pregunta, no una respuesta. Descartá primero una superficie mal escrita, un lote que se inunda, uno que está en otro balneario o derechos en lugar de propiedad.',
      },
      {
        heading: 'Cómo usar nuestro directorio de terrenos',
        body: 'En los terrenos en venta podés filtrar por zona, precio, superficie, precio por m², categoría de suelo, servicios que declara el aviso y distancia al mar, y verlos en el mapa. En las oportunidades están los que piden bastante menos que lotes parecidos de otros anunciantes, los que dan para mirar una cuenta de alquiler y los de zonas que crecieron, cada uno con el motivo y lo que falta verificar. La categoría de suelo y la inundación salen de mapas oficiales cuando el aviso publica un punto; si no, dice «sin dato». Ninguna de las dos páginas reemplaza la respuesta de la intendencia ni el estudio del escribano.',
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
        body: 'La promesa de compraventa, también llamada compromiso de compraventa, es el contrato por el cual comprador y vendedor se comprometen: uno a vender y el otro a comprar, en las condiciones que se pactan. No es todavía la escritura que te hace dueño, pero es el acuerdo serio que fija el precio, la forma y los plazos de pago, la fecha de escritura, quién paga qué gastos y qué pasa si alguna parte se echa atrás. Es la etapa donde de verdad se cierra el negocio; la escritura posterior lo formaliza y transfiere la propiedad. Por eso conviene que la promesa la redacte y controle un escribano.',
      },
      {
        heading: 'La seña: qué es y qué compromete',
        body: 'La seña o arras es una suma que el comprador entrega como señal de que va en serio y a cuenta del precio. Su función es comprometer a ambas partes: si el comprador se arrepiente sin causa, suele perder la seña; si el vendedor se echa atrás, suele tener que devolverla, muchas veces duplicada, según lo pactado. Por eso lo que dice el contrato sobre la seña es clave: definí por escrito cuánto es, a cuenta de qué va y qué pasa exactamente si cae la operación. Una seña bien pactada te protege; una mal redactada te deja expuesto.',
      },
      {
        heading: 'Reserva, seña y promesa: no confundir',
        body: 'Son tres cosas distintas del mismo circuito. La reserva, que en la práctica uruguaya suele instrumentarse en un boleto de reserva, es una suma menor para sacar la propiedad del mercado mientras se estudia el título; suele ser previa y de menor compromiso. La seña se entrega dentro de la operación y ya compromete fuerte a las partes. La promesa es el contrato completo. El orden habitual y prudente es: reservás, el escribano estudia el título, y recién con el título limpio firmás la promesa. Apurar una seña grande antes del estudio de título invierte el orden lógico y te pone la plata en riesgo sin haber verificado nada.',
      },
      {
        heading: 'El riesgo de pagar seña sin promesa',
        body: 'El error más peligroso es entregar una seña importante contra un simple recibo, sin promesa firmada ante escribano y sin haber estudiado el título. Si aparece un problema (que el vendedor no sea el único titular, que haya un embargo o una hipoteca, que la propiedad tenga deudas), recuperar tu plata puede volverse un juicio largo. Sin un contrato claro que diga qué pasa si la operación no se concreta, quedás en una posición débil. La regla práctica: la plata seria se entrega dentro de una promesa bien redactada, con el título ya estudiado, no antes y no por fuera.',
      },
      {
        heading: 'Inscribir la promesa te protege',
        body: 'En Uruguay la promesa de compraventa puede inscribirse en el Registro de la Propiedad, y hacerlo te da una protección importante frente a terceros. Inscripta, tu promesa queda anotada sobre ese inmueble, de modo que si el vendedor intentara venderlo a otro o si aparecieran embargos posteriores, tu derecho como promitente comprador queda resguardado y priorizado. Es una capa de seguridad que muchos compradores desconocen. Coordiná con tu escribano la inscripción cuando la promesa lo justifique, sobre todo si entre la promesa y la escritura pasará tiempo o si pagás en cuotas antes de escriturar.',
      },
      {
        heading: 'Esto es orientación general',
        body: 'Esta guía explica cómo funcionan la promesa y la seña, pero no es asesoramiento legal para tu caso concreto. La redacción de la promesa, las condiciones de la seña, el estudio de título y la inscripción registral deben hacerse con un escribano público, que es el profesional que te protege en la operación. No firmes ni entregues plata sin que un escribano revise el contrato y el título. Para las particularidades legales, consultá a un escribano o abogado; cada operación tiene detalles que conviene atender antes de comprometerte.',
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
        body: 'Cuando alguien fallece, sus bienes, derechos y también sus deudas no pasan solos a los herederos: hay que hacer un trámite que ordene y transfiera legalmente ese patrimonio. Eso es la sucesión. Es indispensable sobre todo cuando hay inmuebles, vehículos empadronados, cuentas bancarias, participaciones en empresas o saldos que un banco no libera sin resolución judicial. Sin sucesión, los herederos pueden usar de hecho algunas cosas, pero no pueden vender, escriturar, ni disponer con seguridad jurídica. En Uruguay la sucesión tramita ante el Poder Judicial, con intervención de abogado, y el escribano interviene después para la parte notarial de la transferencia de bienes.',
      },
      {
        heading: 'Con testamento o sin testamento',
        body: 'Hay dos caminos. Si la persona dejó testamento válido, se abre la sucesión testamentaria y se respeta lo que dispuso, siempre dentro de los límites de la legítima que la ley reserva a los herederos forzosos. Si no dejó testamento, se abre la sucesión intestada o ab intestato, y la ley define quién hereda y en qué orden: primero los descendientes (hijos y, por representación, nietos); a falta de ellos, los ascendientes (padres, abuelos); y recién cuando no hay descendientes ni ascendientes heredan los colaterales, como hermanos o sobrinos, hasta el cuarto grado. El cónyuge tiene un lugar propio: no forma un orden aparte al final, sino que concurre con los descendientes y con los ascendientes a través de la porción conyugal (además de su mitad de gananciales cuando hubo sociedad conyugal), y hereda antes que los colaterales si no quedan descendientes ni ascendientes. La mayoría de las sucesiones en Uruguay son intestadas. En ambos casos el proceso judicial es parecido; cambia quién resulta declarado heredero.',
      },
      {
        heading: 'Los pasos del proceso',
        body: 'El trámite arranca con la apertura judicial, presentando la partida de defunción y acreditando el vínculo de los herederos con partidas de nacimiento o matrimonio. El paso central es la declaratoria de herederos, la resolución en la que el juez reconoce quiénes son los herederos. En paralelo o después se hace el inventario y avalúo de los bienes que deja el fallecido (el acervo). Finalmente viene la adjudicación o partición: cómo se reparten concretamente los bienes entre los herederos. Recién con esos pasos cumplidos el escribano puede inscribir los inmuebles a nombre de los herederos y estos pueden vender o disponer con título saneado.',
      },
      {
        heading: 'Quién interviene: abogado y escribano',
        body: 'Son dos profesionales con roles distintos. El abogado lleva el juicio sucesorio: redacta y firma los escritos, patrocina a los herederos ante el juzgado y consigue la declaratoria. El escribano interviene en la parte notarial y registral: certificados, inscripción de la transferencia de inmuebles en el Registro, y la escritura cuando después se vende. Muchos estudios ofrecen el paquete completo. Es importante que todos los herederos estén de acuerdo con quién los representa, porque si hay conflicto entre ellos el trámite se complica, se encarece y se alarga. Si hay menores o incapaces entre los herederos, además puede intervenir la Defensoría y el proceso tiene controles adicionales.',
      },
      {
        heading: 'Costos y tiempos aproximados',
        body: 'No hay un precio único. El costo depende del valor y la cantidad de bienes, de si hay o no inmuebles, del número de herederos y de si existe conflicto. Se pagan honorarios de abogado y de escribano, tasas y timbres judiciales, costos de partidas y certificados, y cuando hay inmuebles el ITP por la transmisión. Conviene tener claro un punto: en Uruguay no existe un impuesto a la herencia ni un impuesto sucesorio general; lo que se paga por los inmuebles heredados es el ITP, cuyos herederos y legatarios son los responsables (ver la guía sobre impuestos a la herencia). Los honorarios suelen calcularse como un porcentaje del valor del acervo, con topes de referencia de los colegios profesionales. En tiempo, una sucesión sencilla y sin conflicto puede resolverse en varios meses; si hay muchos herederos, bienes complejos o disputas, puede llevar más de un año. Conviene pedir presupuesto por escrito antes de empezar.',
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía explica cómo funciona una sucesión a grandes rasgos, pero cada caso tiene detalles que cambian el resultado: régimen de bienes del matrimonio, existencia de deudas, herederos en el exterior, empresas o bienes en el extranjero. No es asesoramiento profesional. Antes de iniciar el trámite o tomar decisiones sobre bienes heredados, consultá con un abogado y un escribano de tu confianza, y verificá tasas e impuestos vigentes ante el Poder Judicial y la DGI. Una consulta inicial suele evitar errores caros más adelante.',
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
        body: 'En Uruguay no se hereda solo lo que suma. Al aceptar una herencia se recibe el patrimonio del fallecido como un todo: el activo (inmuebles, dinero, vehículos, ahorros) y también el pasivo (deudas, garantías, obligaciones pendientes). Por eso la pregunta correcta no es solo cuánto dejó, sino qué debía. Si las deudas son mayores que los bienes, aceptar sin precauciones puede significar hacerse cargo de un saldo negativo. La buena noticia es que la ley da mecanismos para protegerse: podés aceptar con beneficio de inventario o directamente repudiar la herencia. Nadie está obligado a aceptar una herencia.',
      },
      {
        heading: 'Aceptación pura y simple vs. con beneficio de inventario',
        body: 'Aceptar pura y simplemente significa recibir la herencia sin limitar tu responsabilidad: si las deudas superan a los bienes, en principio podés terminar respondiendo con tu propio patrimonio por lo que faltó. Aceptar con beneficio de inventario es la protección clave: primero se hace un inventario de los bienes y las deudas, y el heredero responde por las deudas del fallecido solo hasta donde alcanzan los bienes heredados, no más allá. Es decir, en el peor caso te quedás sin recibir nada, pero no ponés plata de tu bolsillo. Cuando hay dudas sobre la solvencia del fallecido, el beneficio de inventario es casi siempre la opción prudente. Un dato importante: si entre los herederos hay un menor de edad, la aceptación con beneficio de inventario es obligatoria, justamente para que el menor nunca responda con sus bienes por deudas hereditarias.',
      },
      {
        heading: 'Repudiar la herencia: decir que no',
        body: 'Si está claro que las deudas superan largamente a los bienes, o simplemente no querés involucrarte, podés repudiar, o sea renunciar a la herencia. El que repudia se considera como si nunca hubiera sido heredero: no recibe bienes, pero tampoco responde por las deudas del fallecido. Ojo con un efecto importante: en Uruguay, si repudiás, tu parte no desaparece. Según el caso, puede acrecer a los otros herederos o, si tenés descendientes, ellos pueden quedar en tu lugar por derecho de representación y ser llamados directamente a la herencia del fallecido, con su activo y su pasivo. Es decir, repudiar no siempre saca a tus hijos de la ecuación. Por eso conviene coordinar en familia y con asesoramiento, para no trasladar el problema sin querer a la generación siguiente.',
      },
      {
        heading: 'Cómo protegerse en la práctica',
        body: 'Antes de aceptar, conviene averiguar la situación real del fallecido. Revisá si tenía créditos bancarios, deudas con proveedores, garantías firmadas o inmuebles hipotecados. En el sistema financiero, la Central de Riesgos del BCU y, por separado, el Clearing de Informes privado pueden dar señales del endeudamiento (recordá que no son lo mismo). Verificá deudas con la intendencia por contribución inmobiliaria y patente, y con organismos como DGI y BPS si tenía empresa. Si el panorama no está claro, no aceptes a las apuradas: pedí que la aceptación sea con beneficio de inventario. Ese solo paso limita tu riesgo a lo que efectivamente haya de bienes.',
      },
      {
        heading: 'Un caso frecuente: la casa hipotecada o con seguro',
        body: 'Muchas familias descubren que el bien más grande, la casa, tiene una hipoteca o un préstamo asociado. Ahí importa el detalle: algunos créditos de vivienda, por ejemplo ciertos préstamos de BHU o bancarios, incluyen un seguro de saldo deudor que cancela la deuda si el titular fallece. Si existe ese seguro, la deuda puede extinguirse y la casa pasar libre a los herederos. Si no existe, la deuda continúa y hay que atenderla para conservar el inmueble. No lo asumas en un sentido ni en el otro: pedí al banco o al BHU el estado del crédito y si había cobertura por fallecimiento antes de tomar cualquier decisión.',
      },
      {
        heading: 'Esto es información general',
        body: 'Cada herencia es distinta y las decisiones sobre aceptar, aceptar con beneficio de inventario o repudiar tienen consecuencias legales serias y a veces irreversibles. Esta guía es información general, no asesoramiento profesional. Antes de firmar nada o de dejar pasar plazos, consultá con un abogado o escribano que revise el caso concreto y el estado de deudas del fallecido. Para verificar situación financiera podés apoyarte en la Central de Riesgos del BCU y en el Clearing de Informes, y para deudas tributarias en la DGI, el BPS y tu intendencia.',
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
        body: 'El testamento es el documento por el que decidís, en vida, qué pasa con tus bienes después de tu muerte. En Uruguay no tenés libertad total: la ley reserva una porción llamada legítima para ciertos herederos forzosos, que son los hijos y demás descendientes y, a falta de estos, los ascendientes. Además, el cónyuge sobreviviente tiene un derecho propio y distinto de la legítima, la porción conyugal. Sobre esas partes no podés disponer libremente. Pero sí podés decidir sobre la porción disponible, ordenar cómo repartir para evitar conflictos entre herederos, dejar un legado a alguien puntual, reconocer hijos, designar quién administre, o favorecer a uno de tus herederos dejándole, además de su legítima, esa porción de libre disposición. Un buen testamento no evita la sucesión, pero la ordena y reduce peleas.',
      },
      {
        heading: 'Tipos: abierto y cerrado',
        body: 'El testamento solemne más común es el abierto, otorgado ante escribano: expresás tu voluntad, el escribano la redacta en escritura pública y queda registrada. Su contenido no es secreto para el escribano, y ese registro da mucha seguridad de que aparecerá cuando se necesite. El testamento cerrado es aquel cuyo contenido va dentro de un sobre que se entrega ante escribano sin que se conozca lo escrito adentro; sirve cuando querés máxima confidencialidad, pero es menos habitual y tiene más formalidades. Para la mayoría de las personas, el testamento abierto ante escribano es la opción práctica: claro, registrado y difícil de impugnar por vicios de forma.',
      },
      {
        heading: 'Qué podés y qué no podés disponer',
        body: 'Este es el punto que más sorprende. Si tenés hijos, la mayor parte de tu patrimonio ya está reservada como legítima para ellos y no podés dársela a un tercero ni excluirlos por capricho. Cuanto más hijos, mayor es la porción reservada y menor la porción disponible. Solo sobre esa porción disponible tenés libertad plena: podés dejarla a quien quieras, incluso a alguien ajeno a la familia. Y podés usar esa porción para favorecer a uno de tus herederos forzosos por encima de los demás, dejándosela además de su legítima, dentro de lo que la ley permite. Desheredar a un heredero forzoso solo procede por causas graves y taxativas previstas en la ley, no por voluntad.',
      },
      {
        heading: 'Rol del escribano y costos',
        body: 'El escribano es clave: asesora sobre qué es legalmente posible, redacta el testamento con la forma correcta y lo hace registrar, de modo que se encuentre cuando fallezcas. Esto evita que el documento sea nulo por errores de forma, algo bastante común en testamentos caseros. El costo es un honorario notarial que depende de la complejidad y del estudio; suele ser una suma acotada comparada con lo que cuesta después una sucesión conflictiva. No existe un arancel único obligatorio, así que conviene pedir presupuesto. Frente al riesgo de una disputa familiar larga y cara, hacer un testamento bien hecho suele ser una inversión razonable.',
      },
      {
        heading: 'Cuándo conviene y cómo se modifica o revoca',
        body: 'Conviene testar sobre todo si tenés familia ensamblada, hijos de distintas parejas, un bien que querés que quede a alguien puntual, un socio, una pareja no casada, o simplemente si querés evitar que tus herederos peleen. El testamento es esencialmente revocable: podés cambiarlo o dejarlo sin efecto cuando quieras mientras estés con capacidad. Normalmente un testamento posterior revoca al anterior en lo que sea incompatible, y también podés revocarlo expresamente ante escribano. Por eso conviene revisarlo tras cambios importantes de vida: casamiento, divorcio, nacimiento de hijos, compra o venta de bienes grandes. Un testamento viejo que no refleja tu situación actual puede generar más problemas que soluciones.',
      },
      {
        heading: 'Esto es información general',
        body: 'Las reglas sobre legítima, mejora del heredero, porción conyugal y desheredación tienen matices que dependen de tu situación familiar y patrimonial concreta. Esta guía es información general y no reemplaza el asesoramiento de un profesional. Para hacer un testamento válido y que realmente logre lo que querés, consultá con un escribano, que además lo registrará. Si tu caso involucra empresas, bienes en el exterior o conflictos familiares previsibles, sumá también la mirada de un abogado.',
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
        body: 'La legítima es la parte del patrimonio que la ley uruguaya reserva obligatoriamente a ciertos herederos, llamados forzosos, y de la que el fallecido no puede disponer libremente ni en vida ni por testamento. Es un límite a la voluntad de la persona: por más que quieras dejarle todo a un solo hijo, a tu pareja o a un tercero, la ley protege una porción para quienes tienen derecho a ella. La idea de fondo es proteger a la familia más cercana. Por eso entender la legítima es clave antes de hacer un testamento, de repartir bienes en vida o de calcular qué te corresponde en una herencia.',
      },
      {
        heading: 'Quiénes son los herederos forzosos',
        body: 'Los herederos forzosos en Uruguay son, en primer lugar, los descendientes: hijos y, por representación, nietos si el hijo falleció antes. En segundo lugar, a falta de descendientes, los ascendientes: padres y, si no viven, abuelos. Y está el cónyuge, protegido a través de la figura de la porción conyugal. No todos concurren a la vez ni con el mismo peso: los descendientes desplazan a los ascendientes, y la situación del cónyuge cambia según con quién concurra. Por eso, quién es forzoso y cuánto le toca depende de la composición concreta de la familia al momento del fallecimiento.',
      },
      {
        heading: 'Cuánto se reserva: la legítima según cuántos hijos hay',
        body: 'La porción reservada crece con la cantidad de descendientes. Como referencia general del régimen uruguayo: con un solo hijo o descendiente, la legítima es la mitad del patrimonio; con dos, dos tercios; con tres o más, tres cuartos. Ese bloque se reparte por igual entre los legitimarios que concurren. Si no hay descendientes pero sí ascendientes, la legítima de estos es la mitad de la herencia. Cuanto mayor es la legítima, menor es lo que la persona puede repartir con total libertad. Estas proporciones son estructurales del sistema, pero conviene confirmarlas para tu caso con un escribano, porque la presencia del cónyuge y otras situaciones las ajustan.',
      },
      {
        heading: 'La porción disponible y cómo favorecer a un heredero',
        body: 'Lo que queda después de reservar la legítima es la porción disponible: esa parte sí podés dejarla a quien quieras, incluso a alguien ajeno a la familia, mediante testamento o donaciones. Es tu margen de libertad. A diferencia de otros países como Chile, en Uruguay no existe una porción de mejora separada de la disponible (la llamada cuarta de mejoras): si querés favorecer a uno o algunos de tus herederos forzosos por encima del reparto igualitario, la vía es asignarles parte de la porción disponible, sin tocar la legítima que les corresponde a los demás. Sirve, por ejemplo, para reconocer a un hijo que cuidó a los padres o que trabajó en el negocio familiar. Usar bien la porción disponible es lo que hace valioso a un testamento pensado.',
      },
      {
        heading: 'Por qué no podés desheredar libremente',
        body: 'Una confusión común es creer que uno puede sacar a un hijo o a un heredero forzoso de la herencia por voluntad, por estar enojado o distanciado. No es así. La desheredación de un heredero forzoso solo procede por causas graves y taxativamente previstas en la ley, y debe hacerse por testamento invocando la causa; no basta con el deseo de excluir. Tampoco sirve repartir todo en vida para dejar sin nada a un legitimario: existen mecanismos, como la colación y la reducción de donaciones, que permiten recomponer la legítima afectada. Por eso, cualquier plan que dependa de excluir a un forzoso debería revisarse con un profesional antes de intentarlo.',
      },
      {
        heading: 'Esto es información general',
        body: 'El cálculo concreto de la legítima, la porción disponible, la porción conyugal y la procedencia de una mejora o desheredación depende de la familia concreta y de la normativa vigente, con matices que no caben en una guía. Esto es información general y no asesoramiento profesional. Antes de testar, repartir bienes en vida o reclamar lo que te corresponde en una herencia, consultá con un escribano o un abogado especializado en sucesiones, que revise tu caso puntual.',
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
        body: 'Se escucha seguido la pregunta de cuánto se paga de impuesto a la herencia, muchas veces por comparación con otros países donde heredar un patrimonio grande implica un tributo específico y alto. En Uruguay eso no existe: no hay un impuesto sucesorio o a la herencia que grave el hecho de heredar como tal. Recibir bienes por herencia no genera, por sí mismo, un impuesto calculado sobre el valor heredado. Ahora bien, que no haya impuesto a la herencia no significa que heredar sea gratis. La sucesión tiene costos reales y, cuando hay inmuebles, aparece un impuesto puntual sobre la transmisión que conviene conocer para no llevarse sorpresas.',
      },
      {
        heading: 'Lo que sí se paga: los costos de la sucesión',
        body: 'Para transferir legalmente los bienes del fallecido a los herederos hay que hacer el trámite sucesorio, y ese trámite cuesta. Los principales rubros son los honorarios del abogado que lleva el juicio sucesorio, los honorarios del escribano por la parte notarial y registral, las tasas y timbres judiciales, y los costos de partidas, certificados e inscripciones. Estos honorarios suelen calcularse como un porcentaje del valor de los bienes, con montos de referencia de los colegios profesionales. No son un impuesto al Estado por heredar, sino el costo de ordenar y formalizar la transmisión. Por eso conviene pedir presupuesto antes de empezar y comparar.',
      },
      {
        heading: 'El ITP: el impuesto que sí aparece con inmuebles',
        body: 'Cuando en la herencia hay inmuebles, entra en juego el ITP, el Impuesto a las Transmisiones Patrimoniales que cobra la DGI. Este impuesto grava la transmisión de la propiedad, incluida la que ocurre por causa de muerte. No es un impuesto a heredar en general, sino específicamente a la transferencia de bienes inmuebles. Se calcula sobre el valor real del inmueble fijado por la Dirección Nacional de Catastro, no sobre el precio que vos le pongas. Como referencia general del régimen, la tasa aplicable a los herederos en línea recta ascendente o descendente es menor que la que se aplica a otros herederos. Verificá siempre la tasa y el valor vigentes ante la DGI.',
      },
      {
        heading: 'Plazos y cómo evitar recargos',
        body: 'El ITP por transmisión por causa de muerte tiene un plazo para pagarse contado desde el fallecimiento del causante (en general, alrededor de un año, pero confirmá el plazo vigente ante la DGI); pasado ese plazo, se aplican multas y recargos por mora que encarecen todo. Es un error frecuente demorar años la sucesión pensando que no urge: además de trabar cualquier venta, el retraso puede sumar recargos sobre el ITP y complicar el cálculo. También hay que tener presente que, mientras la sucesión no se resuelve, los inmuebles siguen generando obligaciones como la contribución inmobiliaria de la intendencia. La recomendación práctica es no dejar la sucesión dormida: iniciarla en tiempo suele salir más barato que regularizar tarde.',
      },
      {
        heading: 'Cuando después se vende el bien heredado',
        body: 'Otra confusión es mezclar el costo de heredar con el de vender lo heredado. Son momentos distintos. Al heredar un inmueble pagás el ITP de la transmisión por causa de muerte. Si más adelante vendés ese inmueble, esa venta es otra operación, con su propio ITP de compraventa y, eventualmente, con impuesto a la renta sobre la ganancia de la enajenación (IRPF por incremento patrimonial si sos residente, o IRNR si no lo sos) según el caso. Por eso conviene planificar: a veces conviene regularizar bien la sucesión antes de vender, para tener título saneado y evitar recargos acumulados. Un escribano puede estimarte de antemano el total de costos de heredar y, si corresponde, de vender, para que no haya sorpresas en la escritura.',
      },
      {
        heading: 'Esto es información general',
        body: 'Las tasas del ITP, los valores de Catastro, los plazos y los honorarios profesionales cambian y dependen de cada caso. Esta guía aclara el concepto general de que en Uruguay no hay impuesto a la herencia, pero no reemplaza el asesoramiento profesional ni los valores oficiales. Para conocer el ITP y los plazos vigentes, consultá la DGI; para los costos totales de tu sucesión, consultá con un escribano y un abogado. Verificá siempre las cifras actuales en las fuentes oficiales antes de tomar decisiones.',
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
        body: 'Un 0km pierde una parte importante de su valor en los primeros años, y la caída suele ser más fuerte al principio: apenas lo patentás ya vale menos que lo que pagaste. Esa pérdida no aparece en ninguna boleta, pero es real: es plata que se evapora aunque el auto ande perfecto. Comprar un usado de pocos años deja que otro se haya comido ese golpe inicial. Por eso, si tu prioridad es cuidar el dinero, un usado bien elegido casi siempre rinde más por peso gastado que un 0km, sobre todo si pensás cambiarlo en pocos años.',
      },
      {
        heading: 'Qué te da de verdad el 0km',
        body: 'El 0km ofrece garantía de fábrica, service oficial, historial cero y financiación de la propia marca o del banco, muchas veces con tasas promocionales. Sabés exactamente qué manejaste desde el kilómetro uno. También suele traer tecnología de seguridad más nueva. La contra es el precio y la depreciación. Tiene sentido si vas a tener el auto muchos años, si valorás la tranquilidad de la garantía, o si necesitás algo específico que en el mercado de usados no aparece en buen estado. No es tirar la plata: es pagar por certeza y por años de uso sin sorpresas.',
      },
      {
        heading: 'Los costos ocultos del usado',
        body: 'Un usado barato puede salir caro. Antes de pagar, verificá que no arrastre deudas: patente atrasada, multas y, sobre todo, que no tenga una prenda vigente inscripta, porque si el auto está prendado el acreedor puede reclamarlo aunque vos lo hayas comprado de buena fe. Revisá la titularidad real, que el número de motor y chasis coincidan con la documentación, y pagá una revisación mecánica independiente antes de cerrar. Un mecánico de confianza que no sea del vendedor puede detectar un choque mal reparado, tren delantero gastado o motor cansado que te costarían más que el descuento.',
      },
      {
        heading: 'Financiación: comparar el costo total, no la cuota',
        body: 'Tanto para 0km como para usado te van a ofrecer crédito. El error clásico es mirar solo el valor de la cuota. Fijate siempre en la Tasa Efectiva Anual, en los gastos de otorgamiento y en el seguro que suele ser obligatorio mientras dure el préstamo. En Uruguay podés financiar por banco, por la financiera de la marca, o por cooperativas y entidades como ANDA; cada una tiene condiciones distintas. Un 0km con tasa subsidiada por la marca puede terminar más barato en el total que un usado financiado a tasa alta. Sumá todo el costo del crédito y recién ahí compará.',
      },
      {
        heading: 'Cuándo conviene cada uno',
        body: 'Conviene el usado si querés minimizar la pérdida por depreciación, si vas a cambiar de auto en pocos años, o si tu presupuesto es ajustado y podés pagar una buena revisación mecánica. Conviene el 0km si vas a conservarlo mucho tiempo, valorás la garantía y el service oficial, conseguís una financiación con tasa realmente baja de la marca, o necesitás seguridad y confiabilidad máximas. En el medio hay una opción muy uruguaya: un usado joven, de pocos años y con historial claro, que combina buena parte de la tranquilidad del 0km sin el golpe fuerte de depreciación.',
      },
      {
        heading: 'Antes de firmar, consultá',
        body: 'Esta es una guía general y no reemplaza el consejo de un profesional. Para verificar deudas, prenda y titularidad conviene apoyarse en un escribano o gestor, y para revisar el estado real del vehículo, en un mecánico de confianza independiente del vendedor. Las condiciones de crédito y seguros las regula el Banco Central del Uruguay, y la información de morosidad podés cruzarla entre la Central de Riesgos del BCU y el Clearing de Informes privado. Ante cualquier duda sobre la documentación del auto, pará la operación y pedí asesoramiento antes de pagar.',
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
        body: 'Un crédito prendario es un préstamo en el que el propio auto queda como garantía. Se constituye una prenda que se inscribe en el registro correspondiente, de modo que el vehículo responde por la deuda: seguís usándolo y manejándolo, pero no podés venderlo libremente hasta cancelar el préstamo, y si dejás de pagar el acreedor tiene derecho a ejecutarlo. Como el banco o la financiera tiene esa garantía, suele ofrecer tasas más bajas que un préstamo al consumo sin respaldo. A cambio, el auto queda comprometido durante toda la vida del crédito.',
      },
      {
        heading: 'El costo real: mirá más que la cuota',
        body: 'El número que importa no es la cuota mensual sino el costo total. Fijate en la Tasa Efectiva Anual, que ya incluye intereses y suele reflejar mejor lo que pagás que la tasa nominal. Sumá los gastos de otorgamiento, la inscripción de la prenda y los honorarios de escribano si corresponden. Casi siempre te van a exigir un seguro del vehículo mientras dure el préstamo, cuyo costo corre por tu cuenta y a veces se financia dentro de la misma cuota. Pedí que te muestren el total a pagar en pesos o en unidades indexadas al final del crédito, no solo la cuota.',
      },
      {
        heading: 'Tasa fija, UI y el peso del seguro',
        body: 'En Uruguay muchos créditos se pactan en pesos a tasa fija, y otros en Unidades Indexadas (UI), que se ajustan con la inflación: con UI la cuota en pesos sube con el tiempo aunque la tasa parezca baja. Entender en qué moneda o unidad está tu préstamo es clave para no llevarte sorpresas. Ojo con el seguro que exige el prestamista: no es el SOA (el único seguro obligatorio por ley, que cubre daños a terceros y no al auto), sino una cobertura del vehículo, casi siempre todo riesgo y con los derechos a favor del banco, que te piden como condición del préstamo. Ese seguro no es un detalle, puede sumar bastante al costo mensual. Antes de firmar, pedí el detalle de qué parte de la cuota es capital, qué parte interés y qué parte seguro, para saber realmente cuánto te cuesta el dinero prestado.',
      },
      {
        heading: 'Qué pasa si dejás de pagar',
        body: 'Si entrás en mora, primero te aplican intereses de mora y recargos, y quedás registrado como deudor: esa información puede aparecer tanto en la Central de Riesgos del Banco Central como en el Clearing de Informes privado, dos bases distintas que afectan tu acceso futuro al crédito. Si la mora se sostiene, el acreedor puede ejecutar la prenda y hacer rematar el auto para cobrarse. Y ojo: si lo que se obtiene en el remate no alcanza a cubrir la deuda, podés seguir debiendo el saldo. Perder el auto no siempre borra la deuda completa.',
      },
      {
        heading: 'Comparar con ahorrar y esperar',
        body: 'Antes de tomar el crédito, hacé la cuenta de la alternativa: cuánto tardarías en juntar la plata ahorrando esa misma cuota, y cuánto interés total te ahorrarías comprando de contado o con un adelanto más grande. Un adelanto mayor baja el monto financiado y por lo tanto el interés total. Si podés esperar unos meses y ahorrar, muchas veces terminás pagando bastante menos por el mismo auto. La calculadora de préstamos de Cambio Uruguay estima cuotas e intereses en pesos con el monto, el plazo y la tasa que ingreses. Indicá si la tasa es efectiva anual (TEA) o nominal anual y activá la opción de sumar IVA a los intereses si corresponde a tu oferta. No incluye el seguro, las comisiones ni otros gastos, ni proyecta el valor futuro de la UI o cuánto acumularías ahorrando. Sumá los cargos de tu oferta por separado y hacé aparte la cuenta del ahorro.',
        links: [
          {
            label: 'Estimar cuotas e intereses del préstamo',
            to: '/herramientas/calculadora-prestamo',
          },
        ],
      },
      {
        heading: 'Información general, no asesoría',
        body: 'Esto es información general y no constituye asesoramiento financiero ni legal. Las tasas, la usura y la publicidad del crédito están reguladas en el marco de la Ley de Usura: el Banco Central del Uruguay publica las tasas medias de referencia que determinan los topes máximos permitidos, así que si algo te parece caro, verificá el valor vigente en el sitio del BCU. Antes de firmar una prenda conviene leer bien el contrato y, si tenés dudas sobre la garantía o los gastos de inscripción, consultar con un escribano o un asesor de confianza. Compará ofertas de más de un banco o financiera, porque para el mismo auto las condiciones cambian mucho entre entidades.',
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
        body: 'El precio de compra es solo el comienzo. Tener un auto en Uruguay implica gastos fijos que pagás lo uses o no, y gastos variables que dependen de cuánto manejes. Entre los fijos están la patente, el seguro obligatorio, el seguro voluntario y la depreciación; entre los variables, combustible, mantenimiento, cubiertas y estacionamiento. Sumar todo esto durante un año suele dar una cifra que sorprende, muchas veces bastante mayor que la cuota de un crédito. Pensar el costo total de propiedad, y no solo la compra, evita ajustarte de más y llevarte sorpresas cada mes.',
      },
      {
        heading: 'Patente y SOA: lo que sí o sí pagás',
        body: 'La patente de rodados es un tributo anual que depende del valor de aforo del vehículo, es decir de su modelo y año. Sigue siendo un tributo departamental, pero desde la Ley 18.860 el número dejó de decidirse departamento por departamento: una comisión con delegados de los intendentes, de la OPP y del Ministerio de Economía eleva antes del 31 de octubre de cada año la propuesta de valores de aforo y de alícuotas, y el Congreso de Intendentes la resuelve antes del 15 de noviembre (art. 4). Por eso, para un mismo vehículo, la patente es la misma en cualquier departamento, y la deuda te sigue aunque cambies de intendencia. Las bonificaciones tampoco las inventa cada intendencia: el Texto Ordenado del SUCIVE las fija de una sola forma para todo el país y dice que "serán únicas" —20% si pagás de una vez el monto anualizado dentro del plazo de la primera cuota que te vence, 10% si pagás cada cuota en fecha, y no son acumulables (art. 31 del Texto Ordenado del SUCIVE 2026, que el Congreso de Intendentes aprobó en su 6.ª Sesión Plenaria del 14 de noviembre de 2025; la regla en sí no es nueva: el propio artículo la remite a la sesión del Congreso del 30 de noviembre de 2012)—, y el contrato de fideicomiso les prohíbe a los gobiernos departamentales dar por su cuenta facilidades de pago o amnistías, o cualquier cosa que atente contra "la homogeneidad del monto del tributo de patente de rodados a nivel nacional", salvo que lo acuerde el Congreso de Intendentes. Lo que sí puede ser departamental es una exoneración nueva, y con condiciones: tiene que ser por el 100% del tributo, estar orientada a un público cautivo del departamento y presentarse igual al SUCIVE (art. 16). Aparte, todo auto debe tener el Seguro Obligatorio de Automóviles, el SOA, que cubre lesiones a personas en un accidente pero no los daños materiales. Son dos costos ineludibles: sin patente al día y sin SOA vigente no podés circular en regla ni transferir el vehículo.',
        links: [
          {
            label: 'Autos que no pagan patente: hasta qué año del modelo',
            to: '/guias/autos-que-no-pagan-patente-uruguay',
          },
        ],
      },
      {
        heading: 'Seguro voluntario: no es obligatorio pero conviene',
        body: 'El SOA cubre daños a personas, pero no protege tu auto ni cubre daños materiales a terceros, que pueden ser carísimos. Por eso casi todos suman un seguro voluntario, que va desde una cobertura básica de responsabilidad civil hasta el todo riesgo. El costo depende del valor del auto, tu edad, el uso y la cobertura elegida. No es un gasto menor, pero un solo choque contra un auto caro puede costarte mucho más que años de póliza. Compará coberturas y franquicias entre varias aseguradoras antes de decidir, porque para el mismo vehículo los precios varían bastante.',
      },
      {
        heading: 'Combustible, service y cubiertas',
        body: 'El combustible suele ser el mayor gasto variable, y en Uruguay los precios los fija el Poder Ejecutivo mes a mes, tomando como referencia el Precio de Paridad de Importación que calcula la URSEA, por lo que cambian con frecuencia; conviene verificar el valor vigente antes de hacer cuentas. Cuánto gastes depende de los kilómetros y del rendimiento del auto. Sumale el mantenimiento: cambios de aceite y filtros, service programado, frenos y correa según el modelo. Las cubiertas se gastan y hay que reemplazarlas cada cierta cantidad de kilómetros, y no son baratas. También entran batería, alineación y arreglos imprevistos. Guardá un fondo mensual para mantenimiento, porque estos gastos no avisan y llegan siempre juntos.',
      },
      {
        heading: 'Estacionamiento y la depreciación silenciosa',
        body: 'Si vivís o trabajás en zonas con estacionamiento tarifado, sumá ese costo diario, más cocheras o garaje si los necesitás. Pero el gasto más invisible es la depreciación: cada año tu auto vale menos, y esa pérdida de valor es plata real aunque nunca la pagues en una boleta. Un auto que compraste y vendés años después por menos te costó esa diferencia, además de todo lo anterior. Al calcular cuánto te cuesta tener el auto, incluí la depreciación estimada: es la única forma de ver el costo verdadero y de comparar honestamente con alternativas como el transporte o alquilar cuando lo necesitás.',
      },
      {
        heading: 'Hacé tu propia cuenta',
        body: 'Esta es una guía general y de carácter informativo; los montos exactos cambian según tu vehículo, tu departamento y el año, así que verificá los valores vigentes en las fuentes oficiales: el SUCIVE para la patente, tu aseguradora para el SOA y el seguro voluntario, y la URSEA o ANCAP para el precio actual del combustible. Si tenés dudas puntuales, consultá con un profesional o directamente con el organismo correspondiente. Armá una planilla con todos los rubros anuales, dividilos por doce y vas a tener el costo mensual real de tu auto. Con ese número en la mano podés decidir con datos si el auto que tenés o querés comprar entra cómodo en tu presupuesto.',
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
        body: 'El paso más importante es anterior a pagar. Confirmá que quien vende es el titular real del vehículo y que los datos de la documentación coinciden con el auto: número de motor, número de chasis y matrícula. Verificá que no arrastre deudas de patente ni multas, y muy especialmente que no tenga una prenda vigente inscripta, porque si el auto está prendado el acreedor puede reclamarlo aunque vos ya lo hayas pagado. Con patente, multas o cuotas de convenio adeudadas el auto no se puede transferir, aunque esas deudas todavía no hayan vencido: lo dice el artículo 45 del Texto Ordenado del SUCIVE, que rige en todos los departamentos.',
      },
      {
        heading: 'Los certificados que necesitás',
        body: 'Para transferir hace falta reunir la documentación que acredite que el auto está en regla. El trámite de cambio de titular se hace ante la intendencia del departamento donde está empadronado el auto, que lleva el registro departamental de vehículos, y las listas de requisitos que publican las intendencias no coinciden. Leídas las nueve fuentes oficiales que comparamos (las ocho fichas del catálogo nacional de trámites y el instructivo de Montevideo, noviembre de 2026), lo único que piden las nueve es documento de identidad de quien firma y Seguro Obligatorio de Automotores vigente. La libreta de propiedad y la patente al día figuran en seis, la inspección del vehículo en cuatro (más dos que la piden en algún caso), el certificado de libre de prenda y embargo en tres —en Paysandú y Treinta y Tres con vigencia de 24 horas— y la constancia de domicilio en dos. La libreta nueva sale $ 1.779,52 en 2026 en cualquier departamento, porque el importe lo fija el Texto Ordenado del SUCIVE, y paga sólo el documento del vehículo: el escribano y los certificados van aparte.',
        links: [
          {
            label: 'Cuánto sale transferir un auto: la libreta y lo que pide cada ficha',
            to: '/cuanto-sale-transferir-un-auto-uruguay',
          },
        ],
      },
      {
        heading: 'La firma y el rol del escribano',
        body: 'La compraventa se documenta por escrito y, para dar seguridad a la operación, lo habitual es que las firmas de comprador y vendedor sean certificadas por un escribano, que además puede controlar la documentación y verificar que no haya prenda ni deudas antes de que pagues. No es un gasto de más: es la persona que te protege de comprar un problema. Con ese documento firmado se presenta el cambio de titular ante la intendencia. Coordinar que el pago y la firma ocurran en el mismo momento, con la papelería controlada, es la mejor forma de que nadie quede expuesto.',
      },
      {
        heading: 'El cambio de titular en la intendencia',
        body: 'Con la compraventa firmada y los certificados en regla, se hace efectivo el cambio de titular en el registro de la intendencia, y el auto queda a nombre del comprador. Recién ahí la transferencia está completa a efectos de patente, multas y responsabilidad. Para el vendedor esto es crucial: mientras el auto figure a tu nombre podés seguir recibiendo multas o reclamos por ese vehículo. Por eso no alcanza con entregar el auto y cobrar; hay que completar formalmente la transferencia. Guardá copia de toda la documentación del trámite, tanto si vendés como si comprás.',
      },
      {
        heading: 'Cómo evitar estafas',
        body: 'Las estafas más comunes son autos con prenda oculta, deudas de patente disimuladas, documentación adulterada o un vendedor que no es el verdadero titular. Desconfiá de precios demasiado buenos y de la presión para cerrar rápido sin dejarte verificar nada. Nunca pagues antes de controlar la documentación y de que un escribano confirme que el auto está libre de deudas y prendas. Evitá pagos en efectivo sin recibo y sin testigos. Si algo no cierra, si faltan papeles o si el vendedor esquiva la revisación o la certificación de firmas, frená la operación: es preferible perder la compra que perder la plata.',
      },
      {
        heading: 'Información general, no asesoría',
        body: 'Esta guía es orientativa y no reemplaza el asesoramiento profesional. Los requisitos concretos varían según la intendencia del departamento donde esté empadronado el auto, así que consultá siempre la información oficial de esa intendencia y del SUCIVE para deudas de patente. Para verificar prenda, titularidad y certificar firmas, apoyate en un escribano, que es quien te da seguridad jurídica en la operación. A diferencia de los inmuebles, la transferencia de un auto no paga el impuesto a las transmisiones patrimoniales, que la DGI aplica a los bienes inmuebles y no a los vehículos; de todos modos conviene hacer bien el trámite para que ni comprador ni vendedor queden con problemas después.',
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
        body: 'Es un crédito de consumo que te dan sin garantía real ni garante: alcanza con tu firma y tu identificación. Lo ofrecen bancos como el BROU, financieras y administradoras de crédito como ANDA, cooperativas y algunas fintech. Como la institución no tiene un bien que ejecutar si no pagás, todo el riesgo lo cubre con la tasa: por eso suelen ser bastante más caros que un préstamo hipotecario o prendario. La contracara es la comodidad: el trámite es rápido, muchas veces se resuelve el mismo día y el dinero se acredita enseguida. Esa facilidad es justamente lo que conviene mirar con cuidado antes de firmar.',
      },
      {
        heading: 'Por qué son tan caros',
        body: 'El precio de un crédito no es solo la tasa de interés. Al no haber garantía, la institución cobra una tasa más alta para compensar los casos en que la gente no paga. A eso se suman gastos administrativos, seguros de vida sobre saldo deudor y a veces comisiones por otorgamiento. Todo eso, junto, es lo que terminás pagando de más sobre el dinero que te prestan. Por eso una cuota que parece cómoda puede esconder un costo total muy alto: si el plazo es largo, pagás muchos meses de interés y el préstamo puede terminar costándote bastante más que lo que pediste. La clave es mirar el costo total, no la cuota suelta.',
      },
      {
        heading: 'Leer la tasa efectiva y el costo total antes de firmar',
        body: 'La TNA (tasa nominal anual) es engañosa porque no refleja cómo se acumulan los intereses. La TEA (tasa efectiva anual) muestra mejor el costo anual del dinero y, por la normativa de usura, en Uruguay debe expresarse incluyendo intereses y cargos. Pero el número que de verdad importa es el costo total del crédito: lo que acá se mide con la tasa de interés implícita (también llamada tasa interna de retorno), que junta la tasa más comisiones, seguros y gastos, o sea todo lo que pagás. Dos préstamos con la misma TNA pueden tener un costo total muy distinto según los cargos. Pedí siempre que te muestren esa tasa por escrito y el total a pagar en pesos al final. La normativa del BCU obliga a informar estos datos antes de firmar, así que exigilos y compará préstamos por su costo total, nunca por la cuota.',
      },
      {
        heading: 'La trampa de refinanciar',
        body: 'Cuando la cuota se vuelve difícil, muchas instituciones ofrecen refinanciar: te dan un préstamo nuevo, más grande, para cancelar el viejo y bajar la cuota. El alivio es inmediato, pero casi siempre alargás el plazo y sumás intereses nuevos sobre intereses viejos. Podés terminar debiendo más y por más tiempo, atado a la misma institución. La refinanciación no borra la deuda: la estira y muchas veces la encarece. Solo tiene sentido si conseguís una tasa claramente más baja y un plazo que no se dispare. Antes de aceptar, pedí el costo total del crédito nuevo (la tasa implícita y el total a pagar) y compará ese total con el que ya tenías.',
      },
      {
        heading: 'Cuándo tiene sentido pedirlo',
        body: 'Un préstamo a sola firma puede ser razonable para un gasto puntual e impostergable que no podés cubrir de otra forma, cuando la cuota entra cómoda en tu presupuesto y el plazo es corto. También sirve para consolidar deudas más caras, como el rotativo de una tarjeta, si la tasa nueva es más baja. Lo que casi nunca conviene es usarlo para gastos de consumo que se repiten, para pagar otras cuotas o para tapar un agujero que se va a volver a abrir el mes que viene. Si estás pidiendo prestado para llegar a fin de mes de forma habitual, el problema es el presupuesto, no el crédito, y más deuda lo agranda.',
      },
      {
        heading: 'Herramientas y aviso final',
        body: 'Antes de firmar, hacé el número: usá una calculadora de préstamo para ver cuánto pagás en total y compará el costo total entre instituciones. Si ya estás con atrasos o figurás en el clearing, informate primero sobre cómo regularizar antes de tomar deuda nueva, porque un préstamo caro para pagar otro suele empeorar las cosas. Esta guía es información general para orientarte, no asesoramiento financiero personalizado. Ante dudas concretas sobre tu caso, consultá directamente con la institución, con un asesor de confianza y revisá las tasas y los topes de usura que publica el BCU.',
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
        body: 'La TNA (tasa nominal anual) es la tasa que las instituciones ponen más grande en la publicidad, pero es la que menos te dice. Es nominal porque no considera cada cuánto se cobran o capitalizan los intereses. Un préstamo con TNA del 40 por ciento pero con intereses que se acumulan mes a mes termina costando más que ese 40 por ciento anual. La TNA sirve para el cálculo interno, no para saber cuánto pagás de verdad. Si un vendedor solo te menciona la TNA y la cuota, todavía no tenés la información que importa. Pedí siempre los otros números: la TEA y, sobre todo, el costo total del crédito.',
      },
      {
        heading: 'TEA: el costo real anual del dinero',
        body: 'La TEA (tasa efectiva anual) toma en cuenta cómo se capitalizan los intereses a lo largo del año, así que refleja el costo real anual de la plata que te prestan. Siempre es igual o mayor que la TNA. En Uruguay las tasas fijas se informan justamente en términos efectivos anuales, así que la TEA es un número que vas a ver. Comparar dos préstamos por la TEA es mucho más honesto que compararlos por la TNA, porque pone a ambos en la misma base anual efectiva. Es el número que te deja ver si una tasa es realmente más barata que otra. Aun así, la TEA todavía no incluye comisiones ni seguros, que pueden pesar bastante. Por eso es un buen dato, pero no es el definitivo para decidir.',
      },
      {
        heading: 'El costo total: el número que de verdad importa',
        body: 'El costo financiero total es la mirada más completa: junta la tasa de interés más todos los cargos que pagás, como comisiones de otorgamiento, gastos administrativos y seguros de vida sobre saldo deudor. En Uruguay ese costo total se refleja en lo que la normativa llama tasa de interés implícita o tasa interna de retorno (TIR), que es la tasa que el BCU usa para medir si hay usura. Es lo más cercano a lo que realmente te sale el crédito, expresado como porcentaje anual. Dos préstamos pueden tener la misma TEA pero un costo total muy distinto si uno carga más comisiones. Por eso, para comparar en serio, mirá ese costo total y pedí también el monto total a pagar en pesos al final del plazo. Las instituciones están obligadas a informarte de antemano la tasa, los cargos, los gastos, las comisiones y los seguros del crédito: si te esquivan esos datos, es una señal de alarma.',
      },
      {
        heading: 'Por qué la cuota chica engaña',
        body: 'El truco comercial más común es venderte la cuota, no el préstamo. Una cuota baja casi siempre significa un plazo largo, y un plazo largo significa muchos más meses pagando intereses. Podés terminar pagando el doble de lo que pediste sin darte cuenta, porque cada mes que estirás el crédito suma costo. La cuota mide si podés pagar mes a mes; el costo total y el monto final a pagar miden cuánto te cuesta el préstamo entero. Son cosas distintas. Antes de firmar, preguntá siempre cuánto vas a haber pagado en total al terminar, y compará ese total con lo que recibís hoy.',
      },
      {
        heading: 'Usura y topes que publica el BCU',
        body: 'En Uruguay la usura está regulada: la normativa vigente prohíbe cobrar por encima de ciertos topes. El BCU publica periódicamente las tasas medias del mercado, y a partir de ellas se fijan los máximos legales que una institución puede cobrar según el tipo y el monto del crédito. Para medir si hay usura se mira la tasa implícita, que incluye intereses más comisiones, gastos y seguros. Si te ofrecen un crédito con un costo que supera esos topes, puede haber usura, algo que la ley sanciona. No hace falta que te sepas los porcentajes de memoria: alcanza con saber que existe un tope y que el BCU es la fuente oficial. Ante una tasa que te parece abusiva, consultá los datos que publica el BCU.',
      },
      {
        heading: 'Cómo comparar bien y aviso final',
        body: 'Para elegir entre dos créditos, pedí a cada institución la misma información por escrito: la TEA, el costo financiero total (la tasa implícita) y el monto total a pagar en pesos para el mismo monto y plazo. Compará por el costo total y por ese monto final, nunca por la cuota. Desconfiá de quien solo te muestra la cuota o te apura a firmar. Esta guía es información general para que entiendas los conceptos, no asesoramiento financiero sobre tu caso puntual. Para dudas específicas, consultá con la institución financiera y revisá las tasas medias y los topes de usura que publica oficialmente el BCU, que es el organismo que regula el sistema financiero uruguayo.',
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
        body: 'Refinanciar es cambiar las condiciones de una deuda: tomás un crédito nuevo para cancelar el que ya tenés, normalmente con otra cuota y otro plazo. Unificar o consolidar es juntar varias deudas en una sola, para pagar una única cuota en lugar de varias. Las dos cosas prometen lo mismo: aliviar la cuota mensual y ordenar el bolsillo. Y pueden ser útiles. Pero también pueden ser una trampa si el alivio de hoy se paga con mucho más costo mañana. La pregunta correcta no es si la cuota baja, sino cuánto vas a terminar pagando en total. Ese es el dato que revela si la operación te conviene o no.',
      },
      {
        heading: 'Cuándo sí baja el costo',
        body: 'Refinanciar tiene sentido cuando conseguís una tasa realmente más baja que la que estás pagando. El caso más claro es cambiar deuda cara, como el rotativo de una tarjeta o un crédito de financiera, por un préstamo con una tasa efectiva anual (TEA) más baja, por ejemplo de un banco como el BROU o de una cooperativa. Si además mantenés un plazo parecido, pagás menos intereses y salís antes. También ayuda a ordenarte: una sola cuota, una sola fecha, menos riesgo de olvidarte un pago. La clave es comparar la TEA y el total a pagar de la deuda vieja contra la nueva. Recordá que la TEA que te informan ya debe incluir intereses, gastos, comisiones y seguros, así que sirve para comparar de verdad. Si el total baja de forma clara, la refinanciación te está ayudando.',
      },
      {
        heading: 'Cuándo solo esconde el problema',
        body: 'La refinanciación esconde el problema cuando baja la cuota estirando el plazo sin bajar la tasa. Pagás menos por mes, pero durante muchos más meses, y el total termina siendo mayor. Es especialmente peligroso cuando refinanciás una y otra vez con la misma institución: cada vez debés un poco más y nunca bajás el capital. También es mala señal cuando la nueva operación suma comisiones y seguros que engordan la TEA. En esos casos no estás resolviendo la deuda, la estás pateando para adelante y encareciéndola. El alivio inmediato de una cuota más chica puede costarte caro si no mirás el número final.',
      },
      {
        heading: 'Señales de alarma',
        body: 'Prestá atención a estas señales antes de aceptar. Que solo te hablen de la cuota nueva y nunca de la TEA ni del total a pagar. Que el plazo se alargue mucho para lograr esa cuota. Que la tasa nueva sea igual o más alta que la vieja. Que te ofrezcan refinanciar apenas te atrasás un mes, como solución automática. Que la operación incluya comisiones altas o seguros que no te explican. Y una muy importante: que estés refinanciando para pagar otras cuotas, no un gasto puntual. Si refinanciás de forma repetida solo para llegar a fin de mes, el problema es de flujo, y más deuda no lo arregla.',
      },
      {
        heading: 'Alternativas antes de refinanciar',
        body: 'Antes de tomar deuda nueva, mirá otras salidas. Negociar directamente con el acreedor un plan de pagos o una quita suele ser más barato que refinanciar. Ordenar el presupuesto y recortar gastos libera plata para atacar la deuda más cara primero. Si tenés varias deudas chicas, pagar primero la de mayor tasa reduce el costo total más rápido. Y si la situación te supera, buscar orientación antes de firmar algo nuevo evita empeorarla. Refinanciar es una herramienta más, no la única ni siempre la mejor. Conviene compararla con estas opciones y elegir la que te deje pagando menos en total, no solo menos por mes.',
      },
      {
        heading: 'Cómo decidir y aviso final',
        body: 'Para decidir, poné los números lado a lado: TEA y total a pagar de lo que tenés hoy contra lo que te ofrecen. Si el total nuevo es claramente menor, y el plazo no se dispara, refinanciar te conviene. Si la cuota baja pero el total sube, te están vendiendo alivio, no ahorro. Si querés profundizar en cómo negociar o salir de deudas paso a paso, revisá esa guía específica del sitio. Esto es información general, no asesoramiento sobre tu situación particular. Para casos complejos, consultá con la institución financiera, con un asesor de confianza y revisá las tasas informadas y los topes de usura que publica el BCU en su portal del usuario financiero.',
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
        body: 'En Uruguay se confunden dos cosas distintas. El Clearing de Informes es una base de datos privada, operada por una empresa comercial, que reúne información crediticia de muchas fuentes: bancos, financieras, comercios, servicios y otros. Cuando la gente dice que está en el clearing, se refiere a esto. La Central de Riesgos, en cambio, es del BCU y solo incluye a las instituciones que el BCU regula, como bancos, financieras, cooperativas de ahorro y crédito y administradoras de crédito; ahí figura tu situación y una calificación según cómo venís pagando. Son registros diferentes, con dueños y alcances distintos. Entender cuál te está afectando es el primer paso para poder mejorar tu historial.',
      },
      {
        heading: 'Qué mira cada uno y por qué importa',
        body: 'La Central de Riesgos del BCU clasifica a los deudores del sistema financiero regulado según su comportamiento de pago, y esa calificación la ven los bancos cuando evaluás un crédito. Un mal registro ahí te cierra puertas en el sistema formal. El Clearing privado tiene un alcance más amplio, porque suma incumplimientos con comercios y servicios que no están en el BCU, y lo consultan también empresas para decidir si te venden en cuotas o te dan un plan. Por eso podés estar limpio en uno y con problemas en el otro. Conviene saber en cuál figurás y por qué, porque cada uno se corrige por su lado.',
      },
      {
        heading: 'Cuánto tiempo queda registrada una deuda',
        body: 'La información crediticia negativa no queda para siempre. Según la normativa uruguaya de protección de datos personales, los datos sobre incumplimientos tienen un plazo máximo de permanencia, que en general ronda los cinco años, aunque el plazo exacto puede variar según se trate de una deuda impaga o de una ya cancelada; conviene verificar el plazo vigente ante la unidad de control de datos personales o ante quien administra cada registro. Además, una vez que cancelás la deuda, el registro debe actualizarse para reflejar que pagaste: dejar de figurar como impaga no siempre significa desaparecer de inmediato, porque el dato suele quedar un tiempo marcado como cancelado o saldado antes de borrarse. No te fijes solo en el número de años, porque puede variar según el caso: lo importante es saber que existe un límite y que pagar activa la actualización. Si una deuda vieja o ya cancelada sigue figurando fuera de plazo o como impaga, tenés derecho a reclamar su corrección o eliminación ante quien administra el registro.',
      },
      {
        heading: 'Cómo salir del clearing',
        body: 'No hay un truco para borrar una deuda real: la forma genuina de salir del clearing es regularizar lo que debés. El camino es ubicar exactamente qué deuda te tiene registrado, con qué acreedor y por cuánto, acordar el pago o un plan, cumplirlo y luego verificar que el registro se haya actualizado. Muchas veces el problema no es que no pagaste, sino que pagaste y nadie actualizó el dato, o que la deuda ya está prescripta o fuera de plazo. En esos casos podés reclamar formalmente la corrección. Desconfiá de quien te promete borrarte del clearing por un pago rápido: eso no existe como servicio legítimo.',
      },
      {
        heading: 'Hábitos que reconstruyen tu perfil',
        body: 'Un buen historial se construye con constancia, no de un día para el otro. Pagá siempre en fecha, aunque sea el mínimo indispensable, porque el atraso es lo que más te ensucia. Evitá usar todo el cupo de tus tarjetas: mantener un uso moderado juega a favor. No pidas varios créditos al mismo tiempo, porque las consultas seguidas dan mala señal. Si estás reconstruyendo, un crédito chico bien pagado o una tarjeta usada con prudencia ayudan a mostrar comportamiento sano. Y sobre todo, no tomes deuda nueva para tapar deuda vieja. Con el tiempo, un patrón de pagos puntuales pesa más que un mal antecedente que va quedando atrás.',
      },
      {
        heading: 'Tus derechos y aviso final',
        body: 'Tenés derecho a saber qué datos tuyos figuran en estos registros y a pedir su corrección si son erróneos, están desactualizados o vencidos. La Central de Riesgos la administra el BCU; el Clearing lo opera una empresa privada, y ambos deben permitirte consultar tu información. Si detectás un error, el reclamo se hace ante quien administra cada base. Esta guía es información general y no reemplaza asesoramiento profesional sobre tu caso puntual. Para consultar tu situación en el sistema financiero regulado, dirigite al BCU; para el registro privado, a la empresa que lo administra; y ante un conflicto, podés recurrir al órgano de control de datos personales.',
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
        body: 'Cuando alguien te pide firmar por su deuda, conviene saber en qué rol lo hacés, porque no es igual. El garante o fiador se compromete a responder si el deudor principal no paga. El codeudor, en cambio, es deudor desde el primer día, en el mismo nivel que el titular: la deuda es tan tuya como suya. Y hay un detalle clave: si firmás como fiador solidario, renunciás a exigir que primero le cobren al deudor principal, así que el acreedor puede reclamarte directamente a vos. En la práctica, en Uruguay es muy común que las garantías se firmen como solidarias, lo que te deja tan expuesto como al propio titular.',
      },
      {
        heading: 'Qué asumís realmente al firmar',
        body: 'Firmar como garante o codeudor no es un gesto simbólico ni un favor sin consecuencias: es asumir una obligación real de pago. Si el titular deja de pagar, el acreedor puede reclamarte a vos el total de la deuda, con sus intereses y gastos. Podés terminar pagando algo que no disfrutaste, por un monto que puede crecer con recargos. Además, mientras la garantía esté vigente, esa deuda potencial puede pesar cuando vos mismo quieras pedir un crédito, porque figura como un compromiso tuyo. En los hechos, tu firma vale como si el préstamo fuera tuyo. Por eso nunca conviene firmar por compromiso, apuro o vergüenza a decir que no.',
      },
      {
        heading: 'Cómo te afecta si el titular no paga',
        body: 'Si el deudor principal se atrasa o directamente no paga, las consecuencias caen sobre vos. El acreedor puede exigirte el pago, y si sos fiador solidario o codeudor, sin necesidad de perseguir antes al titular. Podés ir a parar al Clearing de Informes y a la Central de Riesgos del BCU por una deuda ajena, lo que te complica para tus propios créditos, alquileres o compras en cuotas. En casos extremos, la deuda puede terminar en un juicio y en la ejecución de tus bienes o el embargo de parte de tu sueldo, dentro de los límites que fija la ley. Todo esto por algo que firmaste para ayudar a otro. Es el escenario que hay que tener claro antes, no después.',
      },
      {
        heading: 'Cómo protegerte antes de firmar',
        body: 'Si igual vas a firmar, tomá recaudos. Leé el contrato completo y fijate en qué rol quedás: fiador simple, fiador solidario o codeudor. Preguntá por el monto total garantizado, el plazo y si tu responsabilidad tiene un tope o cubre todo lo que el deudor llegue a deber, incluidos recargos. Evaluá honestamente si podrías pagar esa deuda vos, porque esa es la posibilidad real que estás aceptando. Firmá solo por personas y montos que conozcas y en los que confíes de verdad. Pedí copia de todo lo que firmás. Y si algo no te cierra o no lo entendés, no firmes: una vez que firmaste, salir es mucho más difícil.',
      },
      {
        heading: 'Cómo salir de una garantía',
        body: 'Salir de una garantía ya firmada no es automático ni depende solo de tu voluntad. Mientras la deuda esté viva, seguís obligado. Las vías reales son que la deuda se cancele por completo, que el acreedor acepte liberarte, o que se sustituya tu garantía por otra que el acreedor apruebe. Nada de esto ocurre porque vos te arrepientas: hace falta el acuerdo del acreedor y, muchas veces, del propio deudor. Por eso conviene revisar el contrato para ver si prevé alguna forma de liberación o vencimiento. Si te ves atrapado en una garantía y no encontrás salida, buscá asesoramiento legal para analizar tu situación concreta antes de asumir un pago que no te corresponde.',
      },
      {
        heading: 'Aviso final',
        body: 'Ser garante o codeudor es una decisión con peso legal y económico real, no un simple favor. Esta guía es información general para que entiendas los riesgos, no asesoramiento jurídico sobre tu caso. Los contratos de garantía tienen matices importantes según cómo estén redactados, y las consecuencias pueden ser serias. Antes de firmar, o si ya firmaste y estás en problemas, consultá con un abogado o escribano de confianza que revise el documento específico. Para entender cómo una deuda impaga puede afectar tu registro, podés ver también la guía sobre historial crediticio del sitio. La regla más sana sigue siendo simple: no firmes por lo que no podrías pagar vos.',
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
    title: 'Deudas de tarjeta: con el mínimo no salís',
    description:
      'Lo que no pagás va al rotativo y los intereses se cobran sobre intereses. Bola de nieve ordena por monto y avalancha por tasa, que paga menos en total.',
    tag: 'TARJETA',
    updatedAt: '2026-07-18',
    sections: [
      {
        heading: 'Por qué el pago mínimo es una trampa',
        body: 'La tarjeta de crédito te ofrece pagar solo un mínimo cada mes, y ahí está la trampa. Todo lo que no pagás queda financiado a la tasa del rotativo, que es de las más caras del mercado. Al mes siguiente pagás intereses sobre ese saldo, y si volvés a pagar el mínimo, los intereses se siguen acumulando sobre lo que queda. Podés estar pagando puntualmente todos los meses y ver que la deuda casi no baja, o incluso que sube si seguís consumiendo. El pago mínimo no está diseñado para que salgas de la deuda, sino para que sigas pagando intereses el mayor tiempo posible. Salir empieza por dejar de pagar solo el mínimo.',
      },
      {
        heading: 'Entender el interés rotativo',
        body: 'El rotativo es el crédito que se activa cuando no pagás el total de tu resumen. La parte que dejás sin pagar se convierte en un préstamo caro, con una tasa muy alta, y sobre esa base se calculan los intereses del mes siguiente. Como esos intereses se suman al saldo, terminás pagando intereses sobre intereses. Por eso una deuda de tarjeta puede crecer sola aunque no compres nada nuevo. Lo primero, entonces, es dejar de usar la tarjeta para consumo mientras tengas saldo, así frenás que la bola crezca. Y lo segundo es atacar el saldo con pagos por encima del mínimo, porque cada peso extra reduce la base sobre la que te cobran.',
      },
      {
        heading: 'Método bola de nieve',
        body: 'El método bola de nieve ordena tus deudas de menor a mayor monto y las ataca en ese orden. Pagás el mínimo en todas para no atrasarte, y volcás todo el dinero extra que puedas a la deuda más chica hasta liquidarla. Cuando la eliminás, sumás lo que pagabas en ella a la siguiente deuda, y así se va agrandando el pago como una bola de nieve. Su ventaja es psicológica: liquidar deudas enteras rápido te motiva y te muestra que avanzás. No es el método matemáticamente más barato, pero para mucha gente es el que mejor se sostiene en el tiempo, y sostenerlo es justamente lo que hace la diferencia.',
      },
      {
        heading: 'Método avalancha',
        body: 'El método avalancha ordena las deudas por tasa de interés, de la más cara a la más barata. Pagás el mínimo en todas y volcás el dinero extra a la deuda con la TEA más alta, que suele ser el rotativo de la tarjeta. Cuando la terminás, pasás a la siguiente más cara. Es el método que menos intereses te hace pagar en total, porque ataca primero lo que más te cuesta. La contra es que la deuda más cara no siempre es la más chica, así que podés tardar más en ver la primera victoria. Si te motiva el ahorro y podés sostener el plan sin desanimarte, la avalancha es la opción más eficiente en plata.',
      },
      {
        heading: 'Negociar con el emisor',
        body: 'Si el saldo te supera, hablá con el emisor de la tarjeta antes de caer en atraso. Muchas veces aceptan pasar la deuda del rotativo a un préstamo en cuotas con una tasa bastante más baja, o acordar un plan de pagos. Eso puede bajarte el costo de forma real, siempre que compares la TEA nueva con la que venís pagando. Lo que conviene evitar es refinanciar en condiciones caras que solo estiran la deuda: si la tasa no baja de verdad, no te ayuda. Llegar a un acuerdo antes de atrasarte también protege tu historial. Pedí siempre las condiciones por escrito, con el total a pagar, y no aceptes la primera oferta sin comparar.',
      },
      {
        heading: 'Sostener el cambio y aviso final',
        body: 'Salir de la tarjeta no es solo pagar: es cambiar el hábito que te trajo hasta acá. Mientras estés saldando, usá débito o efectivo, armá un presupuesto que deje margen para el pago extra y evitá tomar deuda nueva para cubrir la vieja. Una vez libre, la tarjeta puede seguir siendo útil si la pagás siempre en su totalidad y nunca entrás al rotativo. Esta guía es información general, no asesoramiento sobre tu situación particular. Si la deuda te desborda, buscá orientación y revisá las tasas y topes que publica el BCU. Para negociar o unificar deudas, mirá también las guías del sitio sobre saldar y refinanciar deudas.',
      },
    ],
    related: [
      { label: 'Tarjetas de crédito', to: '/tarjetas-de-credito-uruguay' },
      { label: 'Saldar deudas', to: '/saldar-deudas-uruguay' },
      { label: 'Entender TEA, TNA y CFT', to: '/guias/entender-tea-tna-y-cft' },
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
        body: 'El nominal es el sueldo bruto acordado, la cifra que suele figurar en el contrato o en el aviso de trabajo. El líquido es lo que efectivamente te cae en la cuenta después de los descuentos obligatorios. La diferencia no es un invento del empleador: son aportes a la seguridad social y, si corresponde, retención de IRPF, que la empresa está obligada a descontarte y volcar al BPS y a la DGI en tu nombre. Por eso una parte de tu sueldo nunca la ves como efectivo, pero igual es tuya en el sentido de que financia tu jubilación y tu cobertura de salud. Entender esta distinción es el primer paso para leer cualquier recibo.',
      },
      {
        heading: 'Los aportes personales (y por qué el jubilatorio no queda todo en el BPS)',
        body: 'Sobre tu nominal se descuentan tres aportes personales que el empleador retiene y vuelca al BPS. El más grande es el aporte jubilatorio, de tasa 15%, y acá está lo que ningún recibo te explica: el sistema es mixto, así que la tasa es una sola pero el destino se parte por tramos de sueldo entre el régimen de reparto (solidaridad intergeneracional) y tu cuenta individual en una AFAP. Antes de mirar los tramos hay que saber cuál de los dos regímenes te toca, porque casi todas las explicaciones que circulan mezclan uno con otro. El reparto por tramos de la Ley 20.130 no rige para todo el mundo: su artículo 22 arranca limitándose a "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º", vigencia que el propio BPS ubica el 1.º de diciembre de 2023. Si empezaste a trabajar antes de esa fecha —el caso de la enorme mayoría de quienes hoy miran un recibo—, el artículo 22 no te aplica mientras sigas en el BPS y seguís bajo el esquema de la Ley 16.713. El corte no es de por vida, ojo: el propio artículo 22 agrega que quien estaba afiliado antes de esa fecha y después "ingrese por primera vez en actividades comprendidas en el ámbito de afiliación de otra" entidad previsional —Caja Bancaria, Notarial, de Profesionales Universitarios, retiro policial o militar— se rige por el artículo 22 en esa nueva actividad. Ahí, si no tenés hecha la opción del artículo 8, el aporte jubilatorio va entero al BPS hasta el tope A y lo que pase de ese tope va entero a la AFAP; si la tenés hecha, se reparte mitad y mitad hasta el tope A, va todo al BPS entre el tope A y el tope B, todo a la AFAP a partir del tope B, y lo que excede el tope C es aporte voluntario. Dicho crudo: si ganás por debajo del tope A y nunca hiciste la opción, hoy no está entrando nada a tu cuenta AFAP por el aporte obligatorio. En cambio, si tu primer trabajo fue de diciembre de 2023 en adelante estás en el Sistema Previsional Común: sobre la materia gravada hasta el primer nivel van 10 puntos a solidaridad intergeneracional y 5 puntos a tu ahorro individual; sobre lo que excede ese nivel y hasta el segundo, los 15 puntos van al ahorro individual; y por encima del segundo nivel el aporte del trabajador dependiente pasa a ser voluntario. La tasa es fija, los cortes no, y cada régimen tiene los suyos: consultados en el BPS el 10 de agosto de 2026, los topes A, B y C de la Ley 16.713 estaban en $ 96.279, $ 144.418 y $ 288.836, y los dos niveles del artículo 22 en $ 144.418 y $ 288.836. Confirmalos antes de hacer una cuenta. El aporte al FONASA financia tu mutualista o ASSE: su porcentaje varía según cuánto ganás y si tenés cónyuge o hijos a cargo, moviéndose aproximadamente entre un 3% y un 8%. El aporte al Fondo de Reconversión Laboral (FRL) es chico, del orden del 0,1%, y financia programas de capacitación y reconversión laboral que administra el INEFOP. Estos aportes se calculan sobre el nominal, no sobre el líquido, y aparecen desglosados en tu recibo.',
      },
      {
        heading: 'El IRPF retenido',
        body: 'El IRPF es el impuesto a la renta de las personas físicas y grava el trabajo por encima de un mínimo no imponible. Si tu sueldo supera ese piso, el empleador te retiene una parte cada mes y la adelanta a la DGI. Es un impuesto progresivo por franjas: solo la porción de ingreso que cae en cada tramo paga la tasa de ese tramo, así que nunca todo tu sueldo tributa a la tasa más alta. Lo que te retienen mes a mes es un anticipo estimado; al año siguiente se ajusta con la liquidación anual y puede haber devolución o complemento. Verás la línea de IRPF solo si estás por encima del piso.',
      },
      {
        heading: 'Las partidas: aguinaldo, salario vacacional, horas extra',
        body: 'Además del sueldo del mes, el recibo puede incluir partidas. El aguinaldo (sueldo anual complementario) se cobra en dos medios, alrededor de junio y de diciembre. El salario vacacional es una suma extra para disfrutar la licencia y se paga antes de que la tomes. También pueden figurar horas extra, nocturnidad, presentismo, comisiones o viáticos. Algunas de estas partidas aportan a BPS y pagan IRPF igual que el sueldo; otras, como ciertos viáticos, pueden tener tratamiento distinto. Conviene mirar cada línea: no es lo mismo un ingreso gravado que uno que no lo es, y eso explica variaciones de un mes a otro.',
        links: [
          {
            label: 'Teletrabajo: lo que pone la empresa no es salario',
            to: '/teletrabajo-uruguay',
          },
        ],
      },
      {
        heading: 'Por qué te descuentan tanto y cómo verificarlo',
        body: 'La sensación de que el descuento es enorme suele venir de sumar todo junto: entre aportes personales y, si aplica, IRPF, la diferencia entre nominal y líquido puede ser considerable. Pero cada peso descontado tiene un destino identificable y verificable. Podés cruzar tu recibo con tu historia laboral y tus aportes ingresando a tu cuenta personal del BPS, y con tu situación de IRPF en la web de la DGI. Si algún descuento no cierra, o si aparece un aporte que no reconocés, es motivo para preguntarle a la empresa o consultarlo. Un recibo prolijo detalla nominal, cada aporte, la retención y el líquido final.',
      },
      {
        heading: 'Dónde seguir y una aclaración',
        body: 'Esta es una guía general para leer tu recibo, no asesoramiento contable ni legal para tu caso concreto. El mínimo no imponible y las franjas del IRPF se expresan en BPC y se actualizan cada año cuando cambia el valor de la BPC; las tasas de aporte a la seguridad social se fijan por ley. Para cifras exactas conviene mirar las fuentes oficiales: el BPS para aportes y seguridad social, y la DGI para el IRPF. Si tenés una duda puntual sobre tu liquidación o creés que hay un error, un contador o el propio BPS pueden revisar tu historia laboral. Para estimar tu líquido a partir del nominal, podés usar la calculadora de sueldo del sitio como orientación.',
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
        body: 'El aguinaldo, cuyo nombre técnico es sueldo anual complementario, es un derecho de todo trabajador de la actividad privada y equivale, a grandes rasgos, a un sueldo extra repartido en el año. La idea es simple: por cada peso que ganás a lo largo del período, se te acumula una fracción que se te paga aparte. No es un premio ni algo que la empresa decide dar por buena voluntad: es obligatorio. A diferencia de un bono discrecional, el aguinaldo está establecido por la normativa laboral y se calcula sobre lo efectivamente ganado, así que cuanto más trabajaste y cobraste en el período, mayor es el aguinaldo que te corresponde.',
      },
      {
        heading: 'Cómo se calcula',
        body: 'El cálculo es proporcional a lo que ganaste. En términos generales, el aguinaldo de un período equivale a la doceava parte del total de las remuneraciones nominales que cobraste en ese lapso; dicho de otra forma, sumás todo lo nominal ganado en el semestre y lo dividís entre doce. Por eso no todos cobran lo mismo: entran al cálculo el sueldo, las horas extra, comisiones y otras partidas salariales del período. Si no trabajaste el semestre completo, cobrás la parte proporcional al tiempo efectivamente trabajado. Esta lógica de proporción es la que hace que quien ingresó a mitad de año igual reciba su aguinaldo, aunque más chico.',
      },
      {
        heading: 'Cuándo se cobra: los dos medios aguinaldos',
        body: 'Las dos fechas las fija la norma, no la empresa. La Ley 12.840 obliga a todo patrono a pagar el sueldo anual complementario «dentro de los diez días anteriores al 24 de diciembre de cada año» (artículo 1), y el Decreto-Ley 14.525 faculta al Poder Ejecutivo a que se abone «en dos etapas: lo generado hasta el 31 de mayo dentro del mes de junio y el complemento antes del 24 de diciembre de cada año». Cada año un decreto ejerce esa facultad, así que el tope de la primera cuota es el 30 de junio y el de la segunda es el de la ley, que el decreto del año puede acortar. Cada cuota corresponde a un semestre ya trabajado: la de junio cubre de diciembre a mayo y la de diciembre, de junio a noviembre. Por eso, si empezaste a trabajar en agosto, tu primer aguinaldo llega en diciembre y es proporcional a los meses trabajados desde tu ingreso.',
        links: [
          { label: 'La fecha exacta de este año', to: '/cuando-se-cobra-el-aguinaldo-uruguay' },
        ],
      },
      {
        heading: 'Aportes e impuestos sobre el aguinaldo',
        body: 'El aguinaldo no es plata libre de descuentos. Es materia gravada: sobre él se calculan los aportes personales al BPS igual que sobre el sueldo, y también computa a los efectos del IRPF. Esto sorprende a mucha gente que espera cobrar el aguinaldo entero y ve que el líquido es menor al medio sueldo teórico. La contracara es positiva: como aporta al BPS, el aguinaldo también suma a tu historia laboral y a tu futura jubilación. Al liquidarse en meses donde también cobrás sueldo, la retención de IRPF de ese mes puede subir, algo que después se acomoda en el ajuste anual del impuesto.',
      },
      {
        heading: 'Aguinaldo al terminar el vínculo',
        body: 'Si dejás la empresa antes de que llegue la fecha del pago, no perdés el aguinaldo acumulado. En la liquidación final se te debe abonar la parte proporcional al tiempo trabajado desde el último medio aguinaldo cobrado hasta el día que te vas. Esto vale tanto si renunciás como si te despiden. Es una de las partidas que más se olvida revisar al cerrar un trabajo, junto con la licencia no gozada y el salario vacacional. Si el monto que te liquidan no refleja los meses que trabajaste en el semestre en curso, conviene reclamarlo o consultarlo antes de firmar conforme.',
        links: [
          {
            label: 'Aguinaldo con 3 meses, en negro o enfermo',
            to: '/guias/aguinaldo-casos-especiales-uruguay',
          },
        ],
      },
      {
        heading: 'Dónde verificar y una aclaración',
        body: 'Esta guía explica el mecanismo general del aguinaldo; no reemplaza el asesoramiento de un contador ni la consulta a fuentes oficiales para tu caso. El BPS y el Ministerio de Trabajo publican los criterios y plazos vigentes, y son la referencia ante cualquier diferencia con tu empleador. Si sospechás que el cálculo está mal o que no te pagaron un medio aguinaldo que corresponde, podés plantearlo en el Ministerio de Trabajo o con un asesor laboral. Para estimar cuánto debería darte tu aguinaldo según lo que ganaste en el semestre, podés apoyarte en la calculadora de aguinaldo del sitio.',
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
        body: 'Todo trabajador de la actividad privada tiene derecho a licencia anual paga. La base son veinte días como mínimo (Ley 12.590 art. 1), y para tenerla hay que haber computado doce meses, o veinticuatro quincenas, o cincuenta y dos semanas de trabajo (art. 4). A eso se le suma la antigüedad, y esta es la escala que casi nunca aparece con números: la ley le reconoce "un día complementario de licencia por cada cuatro años de antigüedad" a los trabajadores con más de cinco años de servicios en la misma empresa, aunque la empresa haya cambiado de dueño (art. 2). Traducido al calendario, como lo explica el MTSS: al quinto año generás el primer día extra, y el segundo recién a los ocho años, o sea que a partir de ahí sumás uno cada cuatro años trabajados. Alguien con ocho años en la misma empresa tiene 22 días, y no hay tope: los días por antigüedad se siguen acumulando sin límite. Ojo con el desfasaje: el día que generás un año se goza al siguiente. Al contarlos, ojo con un detalle: dentro del período de licencia no se computan los feriados —lo dice el artículo 1 con todas las letras, salvo que un convenio colectivo aprobado habilite computarlos—, pero los sábados sí se cuentan, justamente por no ser feriados (así lo aclara el MTSS, citando el Decreto 497/978). De los domingos, en cambio, el régimen general no dice nada: el MTSS los excluye expresamente sólo para el trabajador rural, así que no des por hecho que se descuentan. Lo que sí está establecido es que la licencia no puede empezar en tu día de descanso semanal. Es un derecho irrenunciable: no se puede canjear por dinero para seguir trabajando, salvo situaciones especiales previstas por la normativa.',
      },
      {
        heading: 'Cómo se genera la licencia',
        body: 'La licencia no aparece de golpe: se va generando a lo largo del año en proporción al tiempo trabajado. Un año completo de trabajo genera el paquete completo de días; medio año, aproximadamente la mitad. Por eso, si entraste hace pocos meses, ya venís acumulando licencia aunque todavía no llegues al total. Esta lógica de generación proporcional es la que después permite calcular la licencia no gozada cuando alguien deja la empresa antes de tomarse todos sus días. La licencia se genera trabajando, y ciertos períodos, como algunas licencias especiales, pueden computar o no según lo que establezca la normativa vigente.',
        links: [
          {
            label: 'Calculadora de licencia: tus días según la fecha de ingreso',
            to: '/herramientas/calculadora-licencia-y-salario-vacacional',
          },
        ],
      },
      {
        heading: 'Quién elige la fecha, hasta cuándo podés dejarla y si podés partirla en dos',
        body: 'Tres preguntas que en la práctica generan más roce que el cálculo de días, y las tres las contesta la misma ley. La fecha no la elegís vos: la fija el empleador, ajustándose a las normas que dicte el Poder Ejecutivo según las características de cada rama de actividad, y está obligado a comunicar esas fechas, aunque el destinatario de esa comunicación no sos vos: el artículo 5 dice textualmente que "todo patrono está obligado a comunicar al Instituto Nacional del Trabajo y Servicios Anexados, las fechas en que sus trabajadores gozarán de la licencia anual". Que la comunicación vaya a la autoridad laboral no quiere decir que a vos no haya que avisarte: el mismo artículo 5 cierra encomendándole a la reglamentación "todo lo relativo a la notificación a los trabajadores y la documentación que acredite el cumplimiento de la ley". O sea que el deber de notificarte existe; lo que la ley no hace es escribir ella misma cómo, y lo delega en el decreto reglamentario. Hoy eso se instrumenta así: el MTSS aclara que por el Decreto 648/990 la licencia anual ya no se comunica a la Inspección General del Trabajo y de la Seguridad Social, y que por el Decreto 658/991 los listados anuales de licencia —con la fecha de inicio y de fin de cada trabajador, firmados por ellos— se incorporan al Libro Único de Trabajo. Ese listado firmado es, en los hechos, donde tus fechas quedan documentadas y donde se materializa la notificación que el artículo 5 delegó. Segundo, eso no queda abierto en el tiempo: el MTSS es explícito en que la licencia debe gozarse dentro del año inmediato siguiente al que generó el derecho, y agrega un detalle chico que evita discusiones —la licencia no puede empezar en un día de descanso semanal del trabajador—. Y tercero, el fraccionamiento: la regla del artículo 1 es que la licencia se toma en un solo período continuado. Partirla se puede, pero no es un arreglo de pasillo con tu jefe: la ley lo habilita cuando lo autoriza un convenio colectivo debidamente aprobado, en dos períodos continuos y con el menor de los dos nunca por debajo de diez días. Si en tu empresa fraccionan la licencia, lo que corresponde preguntar es qué convenio lo respalda.',
      },
      {
        heading: 'Qué es el salario vacacional',
        body: 'El salario vacacional es una suma extra que se paga para el mejor goce de la licencia; en criollo, plata adicional para que puedas disfrutar tus vacaciones sin resentir tu presupuesto. Es distinto del sueldo que igual seguís cobrando durante la licencia: mientras estás de vacaciones percibís tu jornal de licencia y, además, este complemento aparte. Equivale, en términos generales, al cien por ciento del jornal líquido correspondiente a los días de licencia. La palabra clave es líquido: se calcula sobre el jornal ya descontados los aportes a la seguridad social, no sobre el nominal, lo que lo diferencia de otras partidas del recibo.',
      },
      {
        heading: 'Cómo se calcula y cuándo se paga',
        body: 'Para un trabajador mensual, una forma sencilla de aproximarlo es tomar el sueldo líquido, dividirlo entre treinta para obtener el jornal líquido diario y multiplicarlo por los días de licencia que vas a tomar. Para un jornalero, se multiplica el jornal líquido por los días de licencia que correspondan. El salario vacacional debe abonarse antes de que empieces la licencia, no después: la idea es que salgas de vacaciones con esa plata en mano. Se paga en proporción a los días que efectivamente tomás, así que si fraccionás la licencia, el complemento también se fracciona según los días de cada tramo.',
        links: [
          {
            label: 'Calculadora de salario vacacional con tu sueldo',
            to: '/herramientas/calculadora-licencia-y-salario-vacacional',
          },
        ],
      },
      {
        heading: 'Licencia y salario vacacional al irte de la empresa',
        body: 'Si terminás el vínculo con días de licencia sin tomar, no los perdés: en la liquidación final la empresa debe pagarte la licencia no gozada y el salario vacacional proporcional generados y no disfrutados. Esto vale tanto en renuncia como en despido. Es una de las partidas donde más conviene revisar los números, porque depende de cuánto trabajaste en el año en curso y de los días que quedaron pendientes. Si el cálculo que te presentan no contempla la licencia que generaste desde el último período, o el salario vacacional correspondiente, es razonable pedir el detalle antes de dar por cerrada la liquidación.',
      },
      {
        heading: 'Dónde verificar y una aclaración',
        body: 'Esta es información general y no sustituye una consulta profesional para tu situación concreta. Los días de la Ley 12.590 son un mínimo: el cómputo de ciertos períodos y las particularidades de cada sector pueden tener matices por convenio colectivo, y un convenio puede mejorar el piso legal, nunca empeorarlo. El Ministerio de Trabajo y Seguridad Social publica los criterios oficiales y es la referencia ante diferencias con tu empleador. Si dudás de cómo te liquidaron la licencia o el salario vacacional, podés consultar en el Ministerio de Trabajo o con un asesor laboral. Un contador o el propio recibo detallado te ayudan a chequear que los días y montos estén bien.',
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
        body: 'Cuando te despiden sin que haya una causa grave, tenés derecho a una indemnización por despido. Para los trabajadores mensuales, la regla general es de un mes de sueldo por cada año trabajado, computándose también la fracción de año: cualquier fracción, por chica que sea, suele generar derecho a una mensualidad completa aunque no llegues a completar otro año entero. Esa indemnización tiene un tope: no puede superar el equivalente a seis mensualidades, por más años que lleves en la empresa. Para los jornaleros no rige ese tope: va el régimen en jornales, que se calcula según los días trabajados, tiene su propio máximo y además un mínimo de jornadas por debajo del cual no nace el derecho. Los números están en la sección siguiente, y no son los del mensual. La indemnización compensa la pérdida del empleo y es distinta del resto de partidas que se te adeudan por el trabajo ya realizado, que se pagan igual.',
      },
      {
        heading: 'Qué entra en el "mes de sueldo" que se usa de base',
        body: 'Acá conviene frenar en un punto que casi nadie te explica: el "mes de sueldo" de la indemnización no es tu salario base a secas. La ley habla de la remuneración total de un mes de trabajo, y tanto el Ministerio de Trabajo como la jurisprudencia lo entienden en sentido amplio: integra todo lo que tenga naturaleza salarial y sea normal, habitual y permanente, cualquiera sea su forma de pago. En criollo, la base incluye tus partidas habituales variables —comisiones, horas extra, nocturnidad, quebranto de caja— computadas por promedio, en general de los últimos doce meses, no por el mes pico. También suman su incidencia el aguinaldo, la licencia y el salario vacacional: no como un mes aparte, sino elevando el valor mensual de cálculo en el orden de un quinto. Y las retribuciones en especie normales y permanentes que costea la empresa —pensá en un seguro de salud o mutualista pagado por el empleador— tienen argumento fuerte para integrar la base por su naturaleza salarial. Este último punto es contestado y depende de cada caso: la empresa puede oponer que es un beneficio asistencial exento de aportes. Por eso, pedí la liquidación desglosada y, si dudás, hacela revisar antes de firmar.',
      },
      {
        heading: 'Mensuales, jornaleros y el tope',
        body: 'La distinción entre mensual y jornalero cambia el cálculo. El mensual cobra por mes y su indemnización se mide en mensualidades, con tope de seis. El jornalero cobra por día trabajado y su indemnización se mide en jornales, y ahí los números son otros: el MTSS publica «25 jornales por año de trabajo, si en el año han completado 240 jornadas», y si no las completó «se calculan 2 jornales cada 25 trabajados». El tope también es propio —«150 jornales como máximo»— y hay un piso que conviene saber antes de reclamar: «si no ha llegado a trabajar 100 jornales, no nace el derecho a la indemnización». En ambos casos la lógica es la misma: proteger al trabajador frente a la pérdida del empleo, pero con un límite para no volver el despido impagable. Si tu forma de contratación no es clara, o combinás modalidades, conviene revisar tus recibos, porque de ahí depende bajo qué régimen te corresponde calcular la indemnización.',
      },
      {
        heading: 'El preaviso',
        body: 'A diferencia de otros países, en el régimen común uruguayo el empleador no está obligado por ley general a darte un preaviso antes de despedirte: puede comunicar la decisión y esa misma indemnización cubre la situación. Sin embargo, sí puede existir obligación de preaviso cuando lo establece el contrato individual, el laudo del Consejo de Salarios de tu sector o un convenio colectivo. Por eso vale la pena mirar qué dice el convenio de tu rama: algunos sectores fijan avisos o condiciones adicionales. Si tu caso está amparado por un convenio con preaviso y no se respetó, eso puede dar lugar a un reclamo aparte de la indemnización común.',
      },
      {
        heading: 'Qué incluye la liquidación final',
        body: 'La indemnización no es lo único que te deben al salir. La liquidación final incluye además todo lo ya generado y no cobrado: los días trabajados del mes en curso, la licencia no gozada, el salario vacacional proporcional y el aguinaldo proporcional al tiempo trabajado desde el último medio aguinaldo. Estas partidas te corresponden siempre, incluso si renunciás en lugar de que te despidan, porque son fruto de trabajo ya hecho. Un dato relevante: la indemnización por despido, en su monto legal, está exenta de impuestos y aportes, mientras que otras partidas de la liquidación pueden estar gravadas. Conviene pedir el detalle desglosado para verificar que estén todas y bien calculadas.',
      },
      {
        heading: 'Despido con causa y casos especiales',
        body: 'Si el despido se funda en notoria mala conducta del trabajador, el empleador puede sostener que no corresponde indemnización; pero debe poder probar esa causa grave, no alcanza con afirmarla. Además existen situaciones de protección especial, como el despido de una trabajadora embarazada o casos que la jurisprudencia considera abusivos, donde puede corresponder una indemnización mayor a la común. Estos escenarios son terreno de análisis jurídico fino y muchas veces se dirimen ante la Justicia laboral. Si te despiden alegando una causa que considerás injusta, o sospechás un despido especial, es el momento de asesorarte antes de firmar conformidad con la liquidación.',
      },
      {
        heading: 'Despido indirecto: te vas vos y la empresa paga igual',
        body: 'Hay una situación que no está en ninguna ley general y es la que trae a mucha gente acá: la empresa no te echa, te hace insoportable quedarte. Eso tiene nombre —despido indirecto— y funciona al revés de lo que parece: el vínculo lo cortás vos, pero la ruptura se le imputa al empleador y cobrás lo mismo que si te hubiera echado sin causa. Conviene decir de entrada de dónde sale, porque cambia cómo se usa: no hay una ley general que lo regule. El MTSS no lo lista entre los temas de su Derecho Laboral Uruguayo, y su propia ficha de despido de régimen común —la que sí trae la indemnización, el tope y la notoria mala conducta— no lo menciona. Es construcción de doctrina y jurisprudencia, igual que el ius variandi: se decide sentencia a sentencia, y por eso toda respuesta honesta a «¿me corresponde?» empieza por «depende de lo que puedas probar». Los Tribunales de Apelaciones del Trabajo lo definen así: «En el despido indirecto el empleado se ve constreñido a rescindir el contrato de trabajo en virtud del comportamiento del empleador que ha hecho imposible la continuación de la relación de empleo, aclarando que la resolución ocurre por culpa del empleador, tal como si fuera él quien disolviese el contrato». De ahí sale la consecuencia en plata, en el mismo párrafo: «el derecho del trabajo atribuye al empleado el derecho a reclamar la misma indemnización a la que tendría derecho si fuera despedido injustamente». Una aclaración sobre cómo citamos esto, porque hace a que puedas comprobarlo vos: estas fórmulas se repiten en fallos de los Tribunales de Apelaciones del Trabajo y se leen buscando «despido indirecto» en la Base de Jurisprudencia Nacional Pública del Poder Judicial, pero la BJN no da un enlace permanente por sentencia —su dirección es la del buscador y hay que ingresar el término—, así que no publicamos número de sentencia: preferimos que llegues al texto por el buscador antes que darte un número que no podrías verificar acá. La atribución que sí sostenemos es el tribunal: son los Tribunales de Apelaciones del Trabajo, no la Suprema Corte, que en materia laboral sólo interviene por casación. Que no haya ley general no quiere decir que no aparezca en ninguna norma: hay dos que lo escriben para casos puntuales, y las vemos más abajo.',
      },
      {
        heading: 'Qué incumplimientos lo configuran (y cuáles no alcanzan)',
        body: 'Acá está el filtro que voltea la mayoría de los reclamos. La buena noticia primero: no hay que probar que la empresa quiso echarte. Doctrina y jurisprudencia coinciden en que «para que se pueda dar por configurada una situación de despido indirecto no es necesario demostrar una intencionalidad del empleador de forzar al trabajador a dejar su trabajo». Lo que sí hace falta es gravedad. El incumplimiento «puede derivar de un solo acto o consistir en varios actos u omisiones», pero tiene que ser «grave» o «de entidad» e «imposibilite» o «haga intolerable» la continuación de la relación laboral. Y la contracara está escrita con todas las letras: «no todo incumplimiento causa mecánicamente el aludido despido sino que debe tener cierta entidad y generar un perjuicio relevante, debe reservarse para las situaciones más graves en que un acto patronal torna imposible la continuación de la relación laboral». Hay un detalle más, incómodo pero importante antes de tomar la decisión: tanto el daño como la insoportabilidad «han de ser objetivamente valuables» y «no deben confundirse con estados síquicos». Que el ambiente te esté haciendo mal, por real que sea, no configura por sí solo el despido indirecto; lo que se mide es el incumplimiento del empleador. ¿Qué llegó a configurarlo en casos reales? Plata adeudada, sostenida y documentable. En los fallos de los Tribunales de Apelaciones del Trabajo que se leen buscando «despido indirecto» en la BJN, lo que aparece una y otra vez es eso: el no pago del salario de acuerdo al laudo vigente, el incumplimiento de una sentencia anterior que ya había condenado a pagar rubros como antigüedad y presentismo, salarios adeudados al cese, recibos que no estaban firmados por el trabajador y falta de constancia de pago de la licencia y el salario vacacional del año anterior. No damos número de sentencia por lo dicho más arriba —la BJN no publica enlace permanente por fallo—, así que tomalos como el tipo de incumplimiento que prospera, no como una lista cerrada: si tu caso se parece, lo que corresponde es buscarlo ahí y llevárselo a un abogado laboralista.',
      },
      {
        heading: '¿Hay que intimar antes? Y quién tiene que probar',
        body: 'Dos preguntas que definen si el reclamo sobrevive. La primera: ninguna norma te exige mandar un telegrama antes de considerarte despedido. Pero la jurisprudencia laboral pide «una razonable proporcionalidad entre el incumplimiento y la reacción del trabajador», y de ahí sale la regla práctica: cuando el incumplimiento no es de gravedad y la situación, apreciada objetivamente, no es insostenible, «el trabajador debe recurrir agotar los medios a su alcance para solucionar el diferendo con el empleador recurriendo a las vías del caso para aclarar la situación, antes de que pueda considerarse despedido» (Tribunales de Apelaciones del Trabajo; se lee buscando «despido indirecto» en la BJN, que no publica enlace permanente por sentencia). En criollo: cuanto menos flagrante es el incumplimiento, más necesario es haber reclamado por escrito antes y haber guardado la respuesta. La segunda pregunta es la que más caro sale ignorar, porque acá la carga de la prueba se da vuelta respecto del despido común. En el despido común la ley pone la prueba del lado de la empresa: la Ley 12.597, art. 10, dice que quien fue despedido por notoria mala conducta no cobra indemnización, y agrega que «el empleador deberá probar los hechos constitutivos de la notoria mala conducta». En el indirecto el que afirma sos vos, y los tribunales lo repiten: «es el trabajador quien debe probar los graves incumplimientos patronales que den lugar al instituto invocado», anclándolo en la regla general del art. 139.1 del Código General del Proceso, «corresponde probar, a quien pretende algo, los hechos constitutivos de su pretensión». La consecuencia hay que decirla sin adornos: si te vas y después no lográs probarlo, no cobrás indemnización, porque a los ojos del expediente renunciaste. Antes de dar el portazo, juntá recibos, telegramas, mensajes y testigos, y pedí la audiencia de conciliación en el MTSS. Esas dos cosas tienen norma y conviene nombrarlas: es el paso previo obligatorio al juicio por la Ley 18.572, art. 3 —«Antes de iniciarse juicio en materia laboral, deberá tentarse la conciliación previa»—, y además frena el reloj, porque la Ley 18.091, art. 3, dispone que «la sola presentación del trabajador o su representante ante el Ministerio de Trabajo y Seguridad Social, solicitando audiencia de conciliación […] interrumpe la prescripción».',
      },
      {
        heading: 'Qué se cobra, y los dos casos donde la ley sí lo escribió',
        body: 'Lo primero, y es la regla: se cobra la misma indemnización común que si te hubieran despedido —un mes de sueldo por año o fracción con tope de seis mensualidades para el mensual, el régimen en jornales para el jornalero—, calculada sobre la misma base amplia que explicamos más arriba, más toda la liquidación final ya generada. No hay un plus automático por ser indirecto. Ahora, hay dos lugares donde la ley uruguaya sí escribió la figura, y ahí los números están puestos. Uno es el acoso sexual: la Ley 18.561, art. 11, le da a la víctima el derecho a reclamar «una indemnización por daño moral mínima equivalente a seis mensualidades» y, como alternativa, la opción de «considerarse indirectamente despedido/a, en cuyo caso el despido revestirá el carácter de abusivo y dará derecho a una indemnización especial tarifada de seis mensualidades, de acuerdo con la última remuneración del trabajador/a, la que será acumulable a la indemnización común». Su art. 12 agrega una protección que casi nadie conoce: el trabajador afectado y quienes declararon como testigos no pueden ser despedidos ni sancionados, y «se presume —salvo prueba en contrario— que el despido o las sanciones obedecen a motivos de represalia cuando tengan lugar dentro del plazo de ciento ochenta días de interpuesta la denuncia de acoso en sede administrativa o judicial»; ese despido se califica de abusivo y paga la misma indemnización especial, «con la salvaguarda de la notoria mala conducta». El otro caso es el seguro de paro: el Decreto-Ley 15.180, art. 9, en la redacción vigente que le dio la Ley 18.399, considera producido el despido del suspendido en forma total si al terminar el período máximo de la prestación no lo reintegran, y le da a quien viene cobrando el subsidio «por más de tres meses en situación de trabajo reducido para un empleador» la opción de «considerarse despedido y reclamar la indemnización a que tuviere derecho». Un apunte final, porque es plata: la DGI recordó en la Consulta 6.481 que «por despido cabe entender la ruptura del vínculo laboral», y que una partida pagada por una rebaja salarial sin que el vínculo se rompa no es indemnización por despido y queda gravada por IRPF. Si lo que te ofrecen es un arreglo que no corta el vínculo, no esperes que tenga el tratamiento fiscal del despido. Y una advertencia que vale para todo lo de esta sección: los montos son los que se cobran si el despido indirecto queda configurado, y quien tiene que probar el incumplimiento sos vos.',
      },
      {
        heading: 'Si el trabajo es en casa de familia: el trabajo doméstico va por su propia ley',
        body: 'Esta parte es para el otro lado del mostrador, que en este tema casi siempre es una familia y no una empresa. El trabajo doméstico no se lee con las reglas de industria y comercio: tiene su propia ley, la 18.065, reglamentada por el Decreto 224/007. La jornada está limitada «en un máximo legal de ocho horas diarias, y de cuarenta y cuatro horas semanales» (art. 2), y lo que pase de ahí son horas extra, que el decreto paga con «el 100% de recargo del valor hora común» en días hábiles y «del 150% de recargo del valor hora común» en feriados o días de descanso semanal (art. 7), igual que en el régimen general. Los descansos, en cambio, son propios y conviene leerlos con cuidado. El intermedio es de media hora paga como trabajo efectivo si la persona trabaja «con retiro», y de un mínimo de dos horas si es «sin retiro» (art. 3). El semanal es de «treinta y seis horas ininterrumpidas, que comprenderá todo el día domingo, pudiendo acordar las partes el día de la semana en que se gozará el descanso restante» (art. 4), y el Decreto 224/007 aclara cómo se arma: «a partir del mediodía del día sábado y durante todo el día domingo, o en su defecto, a partir del día domingo y hasta el mediodía del lunes siguiente» (art. 9). Quien trabaja sin retiro suma además un «descanso mínimo nocturno de nueve horas continuas» que el empleador no puede interrumpir (art. 5). La edad mínima para desempeñarse es de dieciocho años, y el INAU puede autorizar desde los quince «cuando medien razones fundadas» (art. 11). Al resto del paquete lo publica el MTSS: licencia anual de 20 días continuos por año completo, o 1,67 días por mes cada 25 días trabajados; aguinaldo en dos fracciones, junio y diciembre; y el plazo de pago del sueldo, que depende de la modalidad y no es uno solo: el mensual «dentro de los primeros 5 días hábiles», el quincenal «dentro de los 5 días hábiles al vencimiento de la quincena» y el semanal «al finalizar la respectiva semana». Sumá la provisión de vestimenta adecuada y herramientas de trabajo sin costo. Un dato que suele cambiarle la cabeza a quien contrata: para controlar, el MTSS puede hacer inspecciones domiciliarias sólo «cuando exista presunción de incumplimiento», con orden judicial expedida por un Juzgado Letrado de Primera Instancia del Trabajo o del Interior, y debe presentarle al juzgado testimonio de lo actuado dentro de las cuarenta y ocho horas (art. 13).',
      },
      {
        heading: 'Despido, registro y aportes de la trabajadora doméstica',
        body: 'Tres cosas que se preguntan siempre. Primero el despido, que es la única diferencia grande con el régimen común: la Ley 18.065, art. 7, establece que «las/os trabajadoras/es domésticas/os, tanto mensuales como jornaleros, tendrán derecho a indemnización por despido desde los noventa días corridos de iniciada la relación laboral, rigiéndose en lo demás por las normas generales sobre despido». O sea: antes de esos noventa días corridos no se genera indemnización, y a partir de ahí se calcula con todo lo que dice esta guía más arriba. Pero ojo con cuál de los dos regímenes te toca, porque «las normas generales» son dos y no una, y el artículo nombra a los dos colectivos. Si la persona cobra por mes, es un mes de sueldo por año o fracción con tope de seis mensualidades. Si cobra por jornal —y en casa de familia la de dos o tres días por semana es de lo más común—, rige el régimen en jornales que publica el MTSS: «25 jornales por año de trabajo, si en el año han completado 240 jornadas», «2 jornales cada 25 trabajados» si no las completó, «150 jornales como máximo» de tope, y «si no ha llegado a trabajar 100 jornales, no nace el derecho a la indemnización». Aplicarle a una jornalera el tope del mensual es liquidar mal, y el error puede caer para cualquiera de los dos lados. Hay además una protección especial: la trabajadora despedida encontrándose en estado de gravidez, y hasta que hayan transcurrido por lo menos ciento ochenta días desde su reintegro efectivo de la licencia, tiene derecho a la indemnización especial del art. 17 de la Ley 11.577 (art. 8). Segundo, el registro, que es donde se cometen las multas evitables. El empleador «debe tener un registro en BPS como titular de Servicio Doméstico» y, si no lo tiene, «ambas inscripciones se realizan en forma simultánea»; el trámite se hace «desde 10 días antes y hasta la fecha de ingreso del trabajador» —el MTSS lo resume como «antes de su ingreso o el mismo día»— y llegar tarde cuesta: el BPS avisa que «por la realización fuera de plazo de cada uno de los trámites, se generan multas de 1 UR» por la inscripción tardía del empleador y por el alta tardía del trabajador. Desde el alta corre además la cobertura del seguro de Accidentes del Trabajo y Enfermedades Profesionales del Banco de Seguros del Estado. Tercero, los aportes: se calculan «sobre la remuneración nominal real del trabajador, no pudiendo ser inferior a los mínimos establecidos por el laudo del grupo 21 Trabajo Doméstico», y esa remuneración incluye «el sueldo, jornal, horas extras, antigüedad, presentismo, nocturnidad, etc.». Y sí, hay que dar recibo: la ley obliga a extender recibo de sueldo (art. 12) y el Decreto 224/007 lo remite a los artículos 38 y siguientes del Decreto 108/007.',
      },
      {
        heading: 'Cuánto es el mínimo de la doméstica: dónde mirarlo, y por qué no lo publicamos',
        body: 'Es la pregunta que trae a la mayoría, y la respuesta honesta es un canal y no una cifra. El piso del sector no lo marca el Salario Mínimo Nacional: la Ley 18.065, art. 6, incorporó al servicio doméstico «en el sistema de fijación de salarios y categorías dispuesto por la Ley Nº 10.449», que es el de los Consejos de Salarios, y el BPS lo dice sin vueltas: los beneficios salariales «son establecidos mediante negociación colectiva del Grupo 21 del Consejo de Salarios». Ese laudo se renegocia por rondas y se ajusta más de una vez al año, así que cualquier número que memorices caduca; por eso no lo publicamos acá. Lo que sí conviene saber es que el mínimo dejó de ser uno solo: el BPS publicó que «a partir del 1.° de julio de 2026 entrarán en vigencia tres categorías laborales para el sector doméstico: cuidados, general y cocina», y que «se determinan según las tareas principales que desarrollan los trabajadores domésticos». Cada una tiene su propio mínimo, y el BPS asignó por defecto «la categoría general a todos los trabajadores activos»: si a tu caso le corresponde otra, sos vos como empleador quien «deberá modificarla» desde el servicio de trabajo doméstico para inscribir trabajadores y modificar datos. El valor vigente de cada categoría se mira en el BPS o en el MTSS el día que liquidás, no en una guía.',
      },
      {
        heading: 'Dónde reclamar y una aclaración',
        body: 'Esta guía es información general y no constituye asesoramiento legal para tu caso. Los montos, topes y plazos de pago están fijados por la normativa laboral vigente y pueden variar según tu sector y convenio. El Ministerio de Trabajo y Seguridad Social es la vía para consultas y para instancias de conciliación, y un abogado laboralista puede evaluar si la liquidación que te ofrecen es correcta o si tenés derecho a reclamar más. No firmes conforme apurado: una vez cobrada y firmada la liquidación, reabrir el reclamo es más difícil. Ante la duda, pedí el detalle por escrito y hacelo revisar antes.',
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
        a: 'Es un punto contestado y casuístico. Hay un argumento fuerte a favor: una retribución en especie normal y permanente costeada por la empresa tiene naturaleza salarial, y eso apoya que integre la base. Pero no es automático: no hay jurisprudencia firme que lo resuelva puntualmente, y la empresa puede oponer que es una prestación asistencial expresamente exenta de aportes. Depende de la prueba de la habitualidad, del recibo y del contrato, y del criterio del juez. Si te lo dejaron afuera, es razonable plantearlo, pero conviene asesorarte antes.',
      },
      {
        q: 'En el recibo, el seguro figura como ingreso y después se descuenta. ¿Qué significa eso?',
        a: 'Es la mecánica típica del salario en especie: se imputa como remuneración en el nominal y luego se neutraliza porque no te lo pagan en efectivo, sino que la empresa se lo abona directo al prestador. Ese patrón es un indicio de que lo tratan como retribución, lo que refuerza el argumento de incluirlo en la base. Pero por sí solo no lo prueba de forma definitiva: es compatible tanto con un salario en especie gravado como con la documentación de una prestación exenta.',
      },
      {
        q: '¿Si una partida no aporta a BPS, entonces no integra la indemnización?',
        a: 'No necesariamente. "Materia gravada" (aporte a BPS) y "salario a efectos indemnizatorios" son conceptos distintos. El que decide para la base es la naturaleza salarial, no si aporta. De hecho hay partidas exentas de aportes —como los tickets de alimentación— que igual computan para la indemnización. Que una partida no aporte a BPS es solo un indicio, no la regla.',
      },
      {
        q: '¿El aguinaldo y el salario vacacional integran la base del despido?',
        a: 'No se suman como un mes extra aparte, pero sí integran la base a través de su incidencia o alícuota, que eleva el valor mensual de cómputo: aguinaldo alrededor de 1/12 (~8,33%), más las incidencias de licencia y salario vacacional, sumando en conjunto cerca del 19-20%. El aguinaldo es indiscutido. El salario vacacional es un punto contestado: una tesis minoritaria le niega naturaleza salarial y lo excluiría, aunque la posición mayoritaria lo incluye.',
      },
      {
        q: 'Me voy yo, harto de la situación. ¿Puedo cobrar la indemnización igual?',
        a: 'Puede corresponderte, y la figura se llama despido indirecto: el vínculo lo cortás vos, pero la ruptura se le imputa al empleador y se cobra la misma indemnización que un despido injustificado. No está en ninguna ley general —el MTSS no lo lista entre sus temas de derecho laboral ni lo menciona en su ficha de despido de régimen común—, así que lo construyen los tribunales del trabajo caso por caso. Lo que exigen es un incumplimiento del empleador «grave» o «de entidad», que «imposibilite» o «haga intolerable» la continuación de la relación, y que lo pruebes vos.',
      },
      {
        q: '¿Tengo que intimar a la empresa antes de considerarme despedido?',
        a: 'Ninguna norma lo exige. Pero la jurisprudencia laboral pide «una razonable proporcionalidad entre el incumplimiento y la reacción del trabajador», y cuando el incumplimiento no es grave y la situación no es objetivamente insostenible, sostiene que el trabajador debe «agotar los medios a su alcance para solucionar el diferendo con el empleador» antes de darse por despedido. Traducido: cuanto menos flagrante es el incumplimiento, más te conviene haber reclamado por escrito primero y guardar la respuesta.',
      },
      {
        q: 'En el despido indirecto, ¿quién tiene que probar?',
        a: 'Vos, y es al revés que en el despido común. Si te despiden alegando notoria mala conducta, la Ley 12.597 art. 10 pone la prueba del lado de la empresa: «el empleador deberá probar los hechos constitutivos de la notoria mala conducta». En el indirecto el que afirma sos vos, y los tribunales lo dicen así: «es el trabajador quien debe probar los graves incumplimientos patronales que den lugar al instituto invocado», por la regla general del art. 139.1 del Código General del Proceso. Si te vas y no lográs probarlo, no cobrás: para el expediente renunciaste.',
      },
      {
        q: '¿El despido indirecto se cobra más caro que el común?',
        a: 'Por regla, no: es la misma indemnización que un despido injustificado, calculada con el régimen que te corresponda —tope de seis mensualidades si sos mensual; el régimen en jornales si cobrás por jornal, con 25 jornales por año si completaste 240 jornadas, 150 de tope y nada por debajo de 100 jornales—. Hay dos casos donde la ley agrega algo. En acoso sexual, la Ley 18.561 art. 11 da una «indemnización especial tarifada de seis mensualidades» que «será acumulable a la indemnización común», y su art. 12 presume represalia —salvo prueba en contrario— si el despido o la sanción caen dentro de los 180 días de la denuncia. Y el Decreto-Ley 15.180 art. 9 habilita a considerarse despedido a quien lleva más de tres meses de subsidio en régimen de trabajo reducido. En todos los casos, el incumplimiento lo tenés que probar vos.',
      },
      {
        q: 'Tengo una empleada doméstica: ¿desde cuándo le corresponde despido?',
        a: 'Desde los noventa días corridos de iniciada la relación laboral. Lo dice la Ley 18.065 art. 7 para mensuales y jornaleros, «rigiéndose en lo demás por las normas generales sobre despido». Pero esas normas generales son dos regímenes distintos, así que el número depende de cómo cobra: si es mensual, un mes de sueldo por año o fracción con tope de seis mensualidades; si cobra por jornal, el régimen en jornales que publica el MTSS, o sea 25 jornales por año si en el año completó 240 jornadas (2 jornales cada 25 trabajados si no las completó), 150 jornales de tope y ninguna indemnización si no llegó a trabajar 100 jornales. Aparte, si el despido ocurre estando embarazada —o hasta 180 días después de su reintegro de la licencia—, corresponde la indemnización especial del art. 17 de la Ley 11.577.',
      },
      {
        q: '¿Cuál es el sueldo mínimo de una empleada doméstica?',
        a: 'No lo publicamos porque caduca: lo fija el laudo del Grupo 21 del Consejo de Salarios, que se renegocia por rondas. La Ley 18.065 art. 6 incorporó al sector al sistema de la Ley 10.449 (Consejos de Salarios) y el BPS aclara que los aportes se hacen sobre la remuneración real, «no pudiendo ser inferior a los mínimos establecidos por el laudo del grupo 21 Trabajo Doméstico». Desde el 1.º de julio de 2026 hay tres categorías —cuidados, general y cocina—, cada una con su mínimo. Mirá el valor vigente en el BPS o el MTSS antes de liquidar.',
      },
      {
        q: '¿Cuándo tengo que inscribir en el BPS a quien trabaja en mi casa?',
        a: 'Antes de que empiece. El BPS admite el trámite «desde 10 días antes y hasta la fecha de ingreso del trabajador» y el MTSS lo resume como «antes de su ingreso o el mismo día». Si no estás registrado como titular de Servicio Doméstico, las dos inscripciones se hacen juntas. Hacerlo tarde tiene costo: «se generan multas de 1 UR» por la inscripción tardía del empleador y otra por el alta tardía del trabajador. Y desde el alta corre la cobertura del Banco de Seguros del Estado por accidentes de trabajo.',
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
        body: 'El IRPF grava los ingresos de las personas físicas, y en el caso del trabajo lo hace de forma progresiva por franjas. Esto es clave para no asustarse: tu ingreso se divide en tramos y cada tramo paga su propia tasa, que va subiendo. La primera franja no paga, y solo la porción de sueldo que entra en cada tramo superior tributa a la tasa de ese tramo. Por eso jamás pagás la tasa más alta sobre todo tu sueldo, sino apenas sobre la parte que supera el límite del tramo anterior. Subir de franja solo encarece la porción nueva del ingreso, no todo el sueldo. Hay un matiz local que conviene tener presente: como las deducciones se calculan con su propia escala y a un factor que baja al cruzar cierto nivel de ingreso, en algunos umbrales puntuales ganar un poco más puede mover el resultado más de lo esperado, así que si estás justo en el borde conviene simular tu caso.',
      },
      {
        heading: 'El mínimo no imponible',
        body: 'El IRPF tiene un piso: por debajo de cierto nivel de ingreso mensual no pagás nada. Ese mínimo no imponible se expresa en BPC, la Base de Prestaciones y Contribuciones, que se actualiza cada año. En términos redondos, recién por encima del entorno de siete BPC de ingreso mensual empieza a aparecer retención. Como la BPC cambia todos los años, el monto exacto en pesos también cambia, así que conviene mirar el valor vigente en la DGI en lugar de fijar una cifra de memoria. Que estés por debajo del piso no te exime de otras obligaciones, pero sí implica que no se te retiene IRPF en el recibo.',
      },
      {
        heading: 'Las deducciones',
        body: 'El IRPF permite deducciones que reducen el impuesto, pero no funcionan restando peso a peso: se suman ciertos conceptos y sobre ese total se aplica una escala propia, y el resultado se descuenta del impuesto calculado sobre tus ingresos. Entre los conceptos deducibles están los aportes personales al BPS y al FONASA, y un monto fijo por cada hijo o menor a cargo (mayor en caso de discapacidad). Aparte de eso, si sos inquilino podés computar un crédito por parte del alquiler de tu vivienda permanente, siempre que identifiques al arrendador ante la DGI. También pueden computar ciertos aportes a AFAP y a cajas profesionales. Declarar bien las deducciones a las que tenés derecho puede bajar sensiblemente lo que pagás o generar una devolución.',
      },
      {
        heading: 'Retención mensual y ajuste anual',
        body: 'Lo que te retienen mes a mes es un anticipo estimado a partir de tu sueldo de ese mes. Pero el IRPF es, en el fondo, un impuesto anual. Por eso, terminado el año, se hace un ajuste que compara lo que efectivamente te retuvieron con lo que realmente correspondía según tu ingreso y deducciones de todo el año. De ese cruce puede surgir una devolución, si te retuvieron de más, o un complemento a pagar, si te retuvieron de menos. Situaciones como cambiar de trabajo, tener más de un empleo o variar mucho tus ingresos suelen generar diferencias, que es exactamente lo que el ajuste anual viene a corregir.',
      },
      {
        heading: 'La declaración jurada y la devolución',
        body: 'Cada año, en las fechas que fija la DGI, corresponde el proceso de liquidación anual del IRPF. Muchos trabajadores con un solo empleo quedan bien liquidados por el sistema, pero presentar la declaración jurada suele convenir para reclamar deducciones que no se cargaron mes a mes, como hijos o alquiler, y así recuperar plata. Si tenés dos trabajos, o combinás trabajo dependiente con honorarios, la declaración deja de ser opcional en la práctica, porque cada empleador retuvo sin ver el ingreso total. La devolución, cuando corresponde, la deposita la DGI. Revisar la declaración con tiempo evita tanto perder devoluciones como llevarte la sorpresa de un complemento.',
      },
      {
        heading: 'Dónde verificar y una aclaración',
        body: 'Esta guía explica el mecanismo del IRPF; no es asesoramiento tributario para tu situación concreta. Las franjas, tasas, el mínimo no imponible y los topes de deducción se expresan en BPC y se actualizan cada año, por lo que la referencia siempre es la DGI, que publica las escalas vigentes y los instructivos de la declaración. Si tenés varias fuentes de ingreso, deducciones complejas o dudas sobre la devolución, un contador puede optimizar tu liquidación y evitar errores. Para estimar cuánto IRPF te corresponde según tu sueldo y tus deducciones, podés usar la calculadora de IRPF del sitio como orientación antes de la declaración.',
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
        body: 'Si trabajás por tu cuenta para clientes de afuera, en algún momento vas a necesitar facturarles, y para eso hace falta estar formalizado ante la DGI y el BPS. Cobrar a una cuenta personal sin factura funciona hasta que el cliente pide comprobante, el banco pregunta por el origen de los fondos o querés acceder a crédito o a cobertura de salud propia. Formalizarte también te da historia laboral y aportes jubilatorios. La vía más común para un freelance es abrir una empresa unipersonal, donde vos sos el titular. Es un trámite relativamente accesible y te habilita a emitir facturas, incluidas las de exportación de servicios, que son las que vas a usar con el exterior.',
      },
      {
        heading:
          'Por qué el banco te complica recibir la plata (y no, no hace falta abrir cuenta afuera)',
        body: 'Es un reclamo que se repite en Reddit: consultás en un banco cómo cobrar ingresos del exterior (gaming, streaming, clientes freelance) y te cruzás con evasivas o con un gerente que te sugiere abrir la cuenta en otro país. No hay una ley uruguaya que te lo prohíba: los bancos están obligados por la Circular N.º 2.311 del BCU (23/11/2018, Recopilación de Normas de Prevención de Lavado de Activos, consultable en bcu.gub.uy) a justificar la procedencia de los fondos y documentar la situación patrimonial y económica de cada cliente. Una cuenta personal que recibe transferencias recurrentes desde afuera sin factura ni contrato de por medio activa esos controles en cualquier banco del mundo, no solo acá. BROU, como banco estatal grande, suele ser el más estricto en este punto (además, bloquea las transferencias de Revolut). Las dos salidas reales, en resumen:',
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
        body: 'No todos los regímenes sirven para lo mismo. El monotributo es un régimen pensado para actividades de muy pequeña escala y venta a consumidores finales, y en general no es el camino para exportar servicios al exterior. La empresa unipersonal sí te permite emitir facturas de exportación, que salen sin IVA cuando el servicio encuadra en la lista del Poder Ejecutivo (ver la sección siguiente: no es una "tasa cero", es que la operación no está gravada). Dentro de las unipersonales, quienes facturan montos bajos pueden quedar comprendidos como pequeña empresa (el llamado Literal E), que paga un IVA mínimo fijo y está exonerada de IRAE. Un punto a tener en cuenta: en Literal E no recuperás el IVA de tus compras como sí ocurre en el régimen general, así que si ese recupero te importa, conviene analizar la unipersonal por el régimen común. Si facturás montos altos y de forma sostenida, o querés separar tu patrimonio personal del de la actividad, algunos evalúan una SRL, más cara de constituir y mantener. La elección correcta depende de cuánto facturás y de tu situación.',
      },
      {
        heading: 'El IVA: "no gravado" no es lo mismo que "tasa cero"',
        body: 'Acá hay una buena noticia y una trampa de vocabulario que se repite en todos lados. La buena: facturada al exterior, la prestación puede salir sin IVA. La trampa: eso no es una "tasa cero". Esa alícuota no existe en Uruguay; el Título 10 publica dos, la básica de 22% y la mínima de 10%. Lo que pasa es otra cosa: la operación NO ESTÁ GRAVADA, por territorialidad. Y no alcanza con que el cliente esté afuera. El Título 10 art. 5 no define qué es exportar un servicio: delega en el Poder Ejecutivo ("Tampoco estarán gravadas aquellas exportaciones de servicios que determine el Poder Ejecutivo"), y el Decreto 220/998 art. 34 abre con "Las operaciones comprendidas en el concepto de exportación de servicios son:" seguido de una lista cerrada, numeral por numeral; el software está en el numeral 11. Si tu servicio no encuadra en ninguno, pagás IVA aunque factures a Estados Unidos. Que no esté gravado, en vez de exento, es justamente lo que te deja el crédito: el Título 10 art. 14 dice que si de las compras que integran el costo de lo exportado resulta un crédito a tu favor, "será devuelto o imputado al pago de otros impuestos o aportes previsionales". En una exención, en cambio, ese crédito hay que prorratearlo. Ojo: en el régimen de pequeña empresa (Literal E) pagás un IVA mínimo fijo y no recuperás nada, así que el recupero recién importa si liquidás por el régimen general; ahí sí, pedí factura a nombre de tu empresa cada vez que comprás algo para trabajar. Y una conclusión de más que conviene no sacar: que el IVA quede en cero no mueve el impuesto a la renta, porque el trabajo lo hacés desde acá.',
      },
      {
        heading: 'El impuesto a la renta: IRAE',
        body: 'Como empresa, la renta de tu actividad tributa IRAE, el impuesto a la renta empresarial, y no IRPF de trabajo dependiente. El IRAE grava la ganancia neta, es decir, ingresos menos gastos admitidos. Existe la posibilidad, para empresas chicas, de liquidar por un régimen ficto que estima la renta como un porcentaje de la facturación, lo que simplifica las cuentas frente a llevar contabilidad completa. Las pequeñas empresas comprendidas como Literal E están directamente exoneradas de IRAE y pagan solo el IVA mínimo. Cuál te conviene depende de tu nivel de gastos reales: con muchos gastos deducibles a veces conviene el régimen real, y con pocos, el ficto. Un contador es clave para elegir bien desde el arranque.',
      },
      {
        heading: 'Los aportes al BPS',
        body: 'Formalizarte implica aportar al BPS como titular de empresa, y esto tiene una cara buena y una a tener en cuenta. La buena: generás historia laboral, jubilación y podés acceder a cobertura de salud. La otra: los aportes patronales y personales de un titular de unipersonal muchas veces se calculan sobre bases fictas y son un costo fijo mensual que existe aunque un mes factures poco. Por eso conviene proyectar ese costo antes de dejar un empleo en relación de dependencia. Si venís de un trabajo dependiente y sumás la actividad por tu cuenta, hay que ver cómo se combinan los aportes. El BPS es la fuente para conocer las bases y montos vigentes.',
      },
      {
        heading: '¿Tu cliente del exterior puede aportar por vos al BPS?',
        body: 'La pregunta llega siempre con nombre de plataforma —Deel, Payoneer, la de turno— pero el nudo es el mismo: cobrás de afuera por una app y querés saber si eso te está dejando algo en la historia laboral. Empecemos por el mito que hay que desarmar, porque circula mucho: no es cierto que sólo una entidad uruguaya pueda inscribirse como empleador. El BPS tiene un trámite específico para lo contrario, «Inscribir dependientes de empresas extranjeras sin establecimiento en el país», que existe «para inscribir ante BPS a quienes trabajen en Uruguay como dependientes para empresas extranjeras sin establecimiento permanente en nuestro país». Se hace en línea, por el servicio «Solicitar trámite registral», tema «Registro de Contribuyentes Exclusivo», con el formulario «Solicitud de inscripción y modificación de contribuyentes REC. 211» cargado con los datos de la empresa; y el propio BPS aclara que el timbre profesional del trámite «será incluido en la cuenta de la empresa», o sea que la firma del exterior termina con cuenta propia ante el organismo. El plazo es corto y conviene mirarlo antes de arrancar: «la inscripción se debe realizar dentro del mes en curso de inicio de actividades del trabajador». Hacia atrás no alcanza con pedirlo: para fechas retroactivas hay que presentar una petición en Mesa de Entrada con «elementos probatorios que sustenten el reconocimiento de la actividad desarrollada». Lo que no vamos a hacer acá es comparar plataformas: qué producto contrata tu cliente, en qué país y bajo qué figura cambia de una a otra y de un mes a otro, y cualquier tabla nuestra envejecería mal. La pregunta útil no es «¿Deel o Payoneer?», es «¿alguien me está inscribiendo como dependiente ante el BPS, sí o no?».',
      },
      {
        heading: 'Cómo verificás que efectivamente te están aportando',
        body: 'No lo tomes por dicho ni por lo que muestre el panel de la plataforma: se chequea del lado del BPS y lleva dos minutos. Lo que queda registrado es tu historia laboral nominada, que el BPS define como «un detalle de los servicios y remuneraciones registradas en BPS a partir del 1/4/1996». La mirás entrando con tu Usuario personal BPS al servicio «Consultar mis aportes», o desde la app BPS Personas, y podés bajarte la constancia: «esta constancia está autenticada con código QR por lo que no es necesario que concurra a BPS para sellarla», así que sirve para presentarla en un banco o en un trámite sin pasar por ventanilla. Si tu actividad no aparece ahí, no hay dependiente, no importa cómo se llame el contrato ni qué prometa el sitio de la plataforma; y sin dependiente tu vía formal es la otra que ya vimos: empresa propia, RUT y factura. Con una consecuencia práctica que conviene saber antes y no después: los meses que cobraste sin que nadie te inscribiera no generan historia laboral por sí solos, y reconocerlos más adelante exige justamente esa petición con elementos probatorios.',
      },
      {
        heading: 'Del lado de la DGI: documentar con CFE no es opcional',
        body: 'Si el camino que te toca es facturar, hay una obligación que conviene tener clara desde el primer cobro y no cuando llega la consulta. La DGI recuerda que «todas las operaciones vinculadas con los impuestos administrados por la DGI deberán estar debidamente documentadas», y que hoy documentar tiene dos formas: la electrónica, regulada por el Decreto 36/012 y la Resolución DGI 798/2012, y la tradicional en papel. La segunda se está cerrando: «a partir del 1/1/2025 todos los contribuyentes de IVA (incluso los de IVA Mínimo) deberán documentar en forma electrónica». La Resolución 2548/2023 fijó el 31 de diciembre de 2024 como límite para que se incorporaran los que faltaban, y estableció que desde el 01/01/2025 «los contribuyentes del IVA deberán adquirir la calidad de emisor electrónico desde que se inscriban, reinicien actividades, o se constituyan»: el que abre hoy no tiene plazo de adaptación. Hay excepciones puntuales, y una te importa si estás eligiendo régimen. La DGI publica siete: los contribuyentes de Monotributo, los de Monotributo Social Mides, los del Aporte Social Único, los del Impuesto a las Rentas de los No Residentes, quienes desarrollan exclusivamente actividades agropecuarias con ingresos inferiores a 4 millones de UI en el ejercicio, quienes realizan exclusivamente actos de agregación de valor en la construcción sobre inmuebles, y los exonerados de los impuestos administrados por la DGI por todas sus operaciones —con la salvedad de los usuarios de zona franca, que no quedan comprendidos en esa excepción—. Si tu caso es alguno de esos, chequealo en la página de la DGI antes de contratar un proveedor de facturación electrónica. Para el exterior, además, el comprobante que corresponde es la e-factura de exportación, que está en los pasos de más abajo.',
      },
      {
        heading: 'Dónde asesorarte y una aclaración',
        body: 'Esta es una guía general con fines informativos y no reemplaza el asesoramiento de un contador, que en este tema es prácticamente indispensable. La exportación de servicios tiene particularidades reales: facturas de exportación, recuperación del IVA de compras, tipos de cambio para las declaraciones y la elección del régimen de IRAE, que un freelance promedio no maneja y donde un error puede costar caro. La DGI regula la facturación y los impuestos, y el BPS los aportes; ambas son las fuentes oficiales y conviene verificar en ellas los valores y requisitos vigentes. Para orientarte sobre qué figura te conviene abrir según cuánto facturás, podés revisar la guía de qué empresa abrir del sitio antes de sentarte con tu contador.',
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
        a: 'Puede. El BPS tiene un trámite propio para eso, «Inscribir dependientes de empresas extranjeras sin establecimiento en el país», pensado «para inscribir ante BPS a quienes trabajen en Uruguay como dependientes para empresas extranjeras sin establecimiento permanente en nuestro país». Se gestiona en línea con el formulario REC. 211, dentro del mes en curso de inicio de actividades del trabajador, y la empresa queda con cuenta propia en el BPS (el timbre del trámite «será incluido en la cuenta de la empresa»). No comparamos plataformas: lo que hay que confirmar es si alguien efectivamente hizo ese trámite por vos.',
      },
      {
        q: '¿Cómo compruebo que me están aportando de verdad?',
        a: 'Mirando tu historia laboral nominada en el BPS, que es «un detalle de los servicios y remuneraciones registradas en BPS a partir del 1/4/1996». Entrás con tu Usuario personal BPS al servicio «Consultar mis aportes» (o por la app BPS Personas) y bajás la constancia, que viene autenticada con código QR y no necesita sello. Si tu actividad no figura ahí, no estás registrado como dependiente, diga lo que diga el contrato o el panel de la plataforma.',
      },
      {
        q: 'Si cobro del exterior y facturo, ¿tengo que emitir factura electrónica?',
        a: 'Sí, si sos contribuyente de IVA. La DGI exige que las operaciones estén debidamente documentadas y, «a partir del 1/1/2025 todos los contribuyentes de IVA (incluso los de IVA Mínimo) deberán documentar en forma electrónica»; desde esa fecha el que se inscribe adquiere la calidad de emisor electrónico desde el arranque, sin plazo de adaptación (Resolución DGI 2548/2023). La DGI publica siete exceptuados: monotributo, Monotributo Social Mides, Aporte Social Único, IRNR, agropecuarias con ingresos inferiores a 4 millones de UI, quienes sólo realizan actos de agregación de valor en la construcción sobre inmuebles, y los exonerados de todos los impuestos de DGI por todas sus operaciones (salvo los usuarios de zona franca).',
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
        body: 'Invertir no es el primer paso, es uno de los últimos. Si tenés deuda cara (saldo de tarjeta, un préstamo al consumo con TEA alta o estás en el Clearing), ningún instrumento seguro te va a rendir más que lo que te cuesta esa deuda. Cancelar una tarjeta que cobra tasas muy por encima de la inflación es la mejor inversión disponible, sin riesgo. Recién cuando no tenés deudas caras y armaste un colchón líquido tiene sentido pensar en poner plata a trabajar. Ahorrar y invertir son cosas distintas: primero se ahorra con constancia, después se decide dónde poner ese ahorro.',
      },
      {
        heading: 'Definí tu horizonte y tu tolerancia al riesgo',
        body: 'La pregunta clave no es cuánto rinde algo, sino cuándo vas a necesitar esa plata. Si la vas a usar en menos de dos o tres años, la prioridad es no perder capital: plazo fijo, fondos conservadores o deuda de corto plazo. Si es plata a diez o veinte años, podés tolerar altibajos a cambio de un rendimiento esperado mayor. El riesgo no es abstracto: es la probabilidad real de ver tu inversión valer menos justo cuando la necesitás. Sé honesto con vos mismo sobre cuánto podés aguantar una caída sin vender por pánico, que es el error más caro.',
      },
      {
        heading: 'Instrumentos accesibles en Uruguay',
        body: 'Desde lo más conservador a lo más volátil: el plazo fijo bancario (en pesos, en UI o en dólares), con garantía de la COPAB hasta ciertos topes que varían según la moneda y conviene confirmar en la propia COPAB; los bonos y letras del Estado uruguayo (renta fija); los fondos de inversión que ofrecen bancos y administradoras locales, que diversifican por vos; y las acciones y ETFs del exterior, a las que se accede por brokers locales o internacionales. Cada escalón suma rendimiento esperado y también riesgo. No hace falta empezar por lo más complejo: un plazo fijo en UI o un fondo conservador son puntos de partida razonables.',
      },
      {
        heading: 'Diversificar y automatizar',
        body: 'No pongas todo en un solo instrumento ni en una sola moneda. Uruguay es una economía bimonetaria: repartir entre pesos, UI y dólares te protege de que una sola variable te arruine el año. Diversificar no maximiza la ganancia, reduce la probabilidad de un golpe grande. Lo que más rinde a largo plazo no es acertar el momento perfecto, sino la constancia: apartar un monto fijo todos los meses, aunque sea chico, y no tocarlo. Automatizá el ahorro apenas cobrás, antes de gastar, para que invertir sea un hábito y no una decisión que se pospone.',
      },
      {
        heading: 'Educación antes que especulación',
        body: 'Si no entendés cómo gana plata un instrumento, no lo compres. La mayoría de las pérdidas grandes de principiantes no vienen de mala suerte sino de meterse en algo que no comprendían, atraídos por una promesa de rendimiento alto. Desconfiá de cualquiera que te garantice ganancias fijas y elevadas: en finanzas, un rendimiento esperado más alto casi siempre viene de la mano de más riesgo, y no existe la ganancia grande, garantizada y sin riesgo. Empezá simple, leé, entendé los costos y las comisiones, y crecé en complejidad a medida que aprendés. La paciencia y el conocimiento rinden más que cualquier atajo.',
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía es educativa y no constituye asesoramiento financiero personalizado. Tu situación concreta (ingresos, deudas, cargas de familia, objetivos) define qué te conviene. Para decisiones importantes conviene consultar con un asesor financiero, un contador o directamente con tu banco, y verificar en el Banco Central del Uruguay (BCU) que cualquier intermediario esté autorizado. La información de rendimientos y garantías cambia, así que confirmá los datos vigentes en las fuentes oficiales antes de comprometer tu dinero.',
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
        body: 'El fondo de emergencia es plata reservada para imprevistos reales: perder el trabajo, un gasto de salud que la mutualista no cubre, arreglar la heladera o el auto. No es para vacaciones ni para una oportunidad de inversión. Su función es que un golpe inesperado no te obligue a endeudarte con tarjeta ni a vender inversiones en mal momento. Por eso se arma antes de invertir: es la base que te permite tomar riesgo con el resto sin miedo. Sin este colchón, cualquier plan de inversión es frágil, porque el primer imprevisto lo desarma.',
      },
      {
        heading: 'Cuánto juntar',
        body: 'La regla habitual es entre tres y seis meses de tus gastos fijos, no de tus ingresos. Contá lo que gastás realmente por mes: alquiler o cuota, comida, UTE, OSE, Antel, transporte, mutualista, cuotas escolares. Si tenés trabajo estable en relación de dependencia, tres meses puede alcanzar. Si sos monotributista, freelance o tenés ingresos variables, apuntá a seis o más, porque tu piso de ingresos es menos predecible. No busques el número perfecto: es mejor tener dos meses guardados hoy que seguir esperando a poder juntar seis de una.',
      },
      {
        heading: 'Dónde guardarlo: líquido y seguro',
        body: 'El fondo de emergencia prioriza disponibilidad y seguridad, no rendimiento. Tiene que estar donde puedas sacarlo en horas o pocos días, sin riesgo de que valga menos justo cuando lo necesitás. Sirven una caja de ahorro, un plazo fijo corto y renovable, o un fondo de inversión muy conservador de rescate rápido. Tené en cuenta que los depósitos bancarios, como la caja de ahorro y el plazo fijo, cuentan con la garantía de COPAB dentro de ciertos límites por persona y por institución, mientras que un fondo de inversión no tiene esa cobertura; verificá los montos cubiertos vigentes en COPAB. No lo pongas en acciones, cripto ni nada volátil: una emergencia suele coincidir con momentos malos del mercado, y ahí no querés estar forzado a vender en pérdida.',
      },
      {
        heading: 'En qué moneda',
        body: 'Depende de en qué moneda gastás. Si tus gastos son en pesos, tener el fondo en pesos evita el riesgo de que el dólar se mueva en contra justo cuando necesitás la plata. Muchos optan por repartir: una parte en pesos para lo inmediato y otra en dólares o UI como reserva de valor de más largo plazo. La UI ajusta por inflación, así que protege el poder de compra sin la volatilidad del dólar. Lo importante es no jugar a adivinar la cotización con tu red de seguridad: el fondo de emergencia no es el lugar para especular.',
      },
      {
        heading: 'Cómo construirlo sin ingresos altos',
        body: 'No hace falta un sueldo grande, hace falta constancia. Apartá un monto fijo apenas cobrás, antes de gastar, aunque sea chico: lo que no ves, no lo gastás. Sumá los extras que aparecen, como el aguinaldo (el sueldo anual complementario que se cobra en dos partes, alrededor de junio y diciembre) o una devolución de IRPF, en vez de gastarlos enteros. Revisá tu presupuesto para encontrar fugas: suscripciones que no usás, comisiones bancarias evitables. El fondo se arma de a poco; lo que importa es empezar y no frenar, no la velocidad.',
      },
      {
        heading: 'Cuándo usarlo y cómo reponerlo',
        body: 'Usalo solo para lo que es: una emergencia genuina e imprevista, no un gasto que podías planificar. Si tenés que echar mano, no te sientas mal: para eso estaba, y evitaste endeudarte. La regla es reponerlo apenas puedas, volviendo a apartar hasta llegar de nuevo al objetivo, antes de retomar otras inversiones. Recordá que esto es información general y no asesoramiento financiero: tu situación personal define el tamaño y la forma ideal de tu fondo. Ante dudas serias sobre tu economía, conviene hablar con un asesor o contador.',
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
        body: 'Un plazo fijo es un depósito en el que le prestás plata al banco por un plazo pactado a cambio de una tasa de interés conocida de antemano. Al vencimiento recuperás el capital más los intereses. Es de los instrumentos más simples y previsibles: sabés cuánto vas a cobrar y cuándo. A cambio de esa certeza, el rendimiento suele ser modesto y la plata queda inmovilizada hasta el vencimiento; retirarla antes puede implicar perder intereses o no estar permitido. Es una herramienta de conservación de capital, no de crecimiento agresivo.',
      },
      {
        heading: 'Pesos vs UI vs dólares',
        body: 'En pesos, la tasa nominal suele ser la más alta, pero tenés que descontarle la inflación para saber lo que ganás de verdad. En UI (unidad indexada, que ajusta por inflación), el capital acompaña la suba de precios y encima te pagan una tasa por encima: protege tu poder de compra. En dólares, las tasas son bajas y ganás si el dólar sube frente al peso, pero perdés poder de compra si tus gastos son en pesos y el dólar queda quieto. No hay una opción siempre ganadora: depende de en qué moneda vas a gastar esa plata.',
      },
      {
        heading: 'Tasa real frente a la inflación',
        body: 'El error más común es mirar la tasa nominal y creer que eso es lo que ganás. Lo que importa es la tasa real: la nominal menos la inflación del período. Si un plazo fijo en pesos paga una tasa nominal pero la inflación se la come casi entera, tu ganancia real es mínima o incluso negativa en poder de compra. Por eso la UI es interesante para el ahorrista conservador uruguayo: al indexarse a la inflación, te ayuda a no perder poder adquisitivo, y la tasa que paga encima es tu ganancia real. Tené presente que los intereses de un plazo fijo suelen estar gravados por IRPF (rentas del capital), que el banco te retiene, así que tu rendimiento neto es algo menor a la tasa publicada; confirmá la retención vigente con tu banco o en DGI. Compará siempre contra la inflación, no en el vacío.',
      },
      {
        heading: 'La garantía de COPAB',
        body: 'Los depósitos en bancos uruguayos cuentan con el respaldo del Fondo de Garantía de Depósitos que administra COPAB. La cobertura es por persona y por institución, y tiene topes: según COPAB, actualmente alcanza hasta el equivalente a UI 250.000 para depósitos en moneda nacional y hasta USD 10.000 para depósitos en moneda extranjera, incluyendo capital e intereses. No pagás prima por esta garantía. Si tu depósito supera esos límites, conviene repartirlo entre instituciones. Verificá los montos vigentes directamente en COPAB, ya que pueden actualizarse.',
      },
      {
        heading: 'Liquidez: la contracara',
        body: 'El plazo fijo inmoviliza tu plata hasta el vencimiento. Esa es su principal desventaja frente a una caja de ahorro. Por eso no es el mejor lugar para todo tu fondo de emergencia si necesitás disponibilidad inmediata, aunque un plazo fijo corto y renovable puede servir para una parte. Una estrategia común es escalonar vencimientos: dividir el monto en varios plazos fijos que vencen en fechas distintas, para tener liquidez periódica sin romper todo de golpe. Elegí el plazo según cuándo creés que vas a necesitar esa plata, no según la tasa más alta.',
      },
      {
        heading: '¿Entonces conviene?',
        body: 'El plazo fijo conviene como pieza conservadora de una cartera: para preservar capital, para plata que vas a usar en el corto plazo o para quien no tolera volatilidad. No es un instrumento para hacer crecer el patrimonio a largo plazo, porque su rendimiento real suele ser bajo. Para plazos largos, otros instrumentos suelen rendir más. Esto es información general y no asesoramiento: compará tasas entre bancos, mirá la tasa real contra la inflación, tené presente los impuestos y confirmá condiciones y garantías vigentes en fuentes oficiales (BCU, COPAB, DGI) o con un profesional antes de decidir. Podés usar un conversor de UI y una calculadora de plazo fijo para simular tu caso.',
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
        body: 'Hay dos caminos. Uno es a través de corredores de bolsa y bancos locales, que operan mercados del exterior por vos: la ventaja es soporte en español, respaldo local y que el intermediario esté regulado por el BCU; la desventaja suele ser mínimos más altos y comisiones mayores. El otro es abrir una cuenta directamente en un broker internacional que acepte residentes uruguayos: mínimos bajos y costos reducidos, pero toda la gestión, el idioma y el papeleo quedan de tu lado. Cualquiera sea el camino, verificá la reputación y regulación del intermediario antes de transferir plata.',
      },
      {
        heading: 'ETFs vs acciones individuales',
        body: 'Comprar una acción es apostar a una sola empresa: si le va bien ganás, pero concentrás mucho riesgo en un solo nombre. Un ETF es un fondo que cotiza en bolsa y agrupa cientos o miles de empresas en una sola compra; por ejemplo, un ETF que replica un índice amplio te da un pedacito de todo el mercado de una vez. Para la mayoría de los que empiezan, un ETF diversificado de bajo costo es más sensato que elegir acciones sueltas, porque reduce el riesgo específico y no depende de que aciertes qué empresa va a ganar. Diversificación instantánea por poco costo.',
      },
      {
        heading: 'Costos y mínimos que hay que mirar',
        body: 'Los costos erosionan el rendimiento y muchos son fáciles de pasar por alto. Fijate en: la comisión por operación (comprar y vender), la comisión anual del ETF o fondo, los costos de transferir dinero desde y hacia Uruguay, el spread de cambio si convertís pesos a dólares, y los mínimos de apertura o de operación. Sumadas, estas comisiones pueden hacer la diferencia entre ganar y empatar, sobre todo con montos chicos. Compará estructuras de costos entre intermediarios antes de elegir, y evitá operar de más: cada compra y venta paga peaje.',
      },
      {
        heading: 'Impuestos en Uruguay: qué cambió en 2026',
        body: 'Desde el 1 de enero de 2026, por un cambio en la normativa vigente (la Ley de Presupuesto), se amplió lo que grava el IRPF sobre las rentas del exterior de los residentes fiscales. Ojo con una confusión frecuente: los rendimientos de capital del exterior (intereses y dividendos) ya venían tributando IRPF desde hace más de una década, no son la novedad. Lo que se agregó ahora es que también quedan gravados los incrementos patrimoniales, es decir la ganancia al vender acciones o ETFs en el exterior. La tasa general para estas rentas ronda el 12%, pero confirmá el valor y las condiciones vigentes en la DGI porque el régimen sigue reglamentándose. Si en el exterior ya te retuvieron un impuesto por esas rentas, en general podés acreditar lo pagado afuera contra el IRPF uruguayo, sin superar el impuesto que corresponde acá. La normativa también prevé, para inversiones custodiadas por intermediarios uruguayos, casos con una tasa reducida y regímenes opcionales. Es un tema en evolución.',
      },
      {
        heading: 'Declarar bien: no es opcional',
        body: 'Invertir afuera no te exime de declarar acá. Con el régimen actual, quien es residente fiscal uruguayo y obtiene rentas de capital del exterior debe considerarlas en su IRPF. Guardá los comprobantes de compra, venta, dividendos y de cualquier impuesto retenido en el exterior: los vas a necesitar para liquidar y para reclamar el crédito fiscal. Las reglas de fuente, tasas y créditos tienen matices que conviene revisar con un contador, sobre todo el primer año bajo el régimen nuevo. No declarar puede salir mucho más caro que el impuesto mismo.',
      },
      {
        heading: 'Esto es información general',
        body: 'Esta guía explica mecanismos, no reemplaza asesoramiento profesional. La tributación de inversiones del exterior es un área que se amplió en 2026 y sigue reglamentándose, con detalles que dependen de tu situación. Antes de invertir montos relevantes, consultá con un contador para tu caso concreto y confirmá las tasas y condiciones vigentes en la DGI. Para el intermediario, verificá su autorización en el BCU. Y recordá el principio básico: no compres nada que no entiendas, por más que la rentabilidad histórica parezca tentadora.',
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
        body: 'En la renta fija le prestás plata a un emisor (el Estado, una empresa o el Banco Central) y este se compromete a devolverte el capital en una fecha y a pagarte intereses en el camino. Se llama fija porque las condiciones (plazo, tasa o forma de cálculo) se conocen al emitir. No significa que no tenga riesgo: si el emisor no paga, perdés; y si vendés el bono antes del vencimiento, su precio puede haber subido o bajado. Pero comparada con las acciones, la renta fija es más previsible, y por eso es la columna conservadora de muchas carteras.',
      },
      {
        heading: 'La deuda soberana uruguaya',
        body: 'El Estado uruguayo se financia emitiendo bonos y notas del Tesoro, en pesos, en UI y en dólares. Al comprarlos, le prestás al país y cobrás intereses periódicos. Uruguay tiene calificación de grado inversor, lo que refleja una percepción de riesgo relativamente baja en la región, aunque ningún soberano está exento de riesgo. Los títulos en UI son atractivos para el ahorrista local porque ajustan por inflación y suman una tasa real. Los plazos van de cortos a muy largos: elegí según cuándo necesitás la plata, porque vender antes te expone a las variaciones de precio del mercado.',
      },
      {
        heading: 'Las Letras de Regulación Monetaria',
        body: 'Las Letras de Regulación Monetaria (LRM) las emite el Banco Central del Uruguay como herramienta de política monetaria, y son deuda de corto plazo, principalmente en pesos aunque también las hay en unidades indexadas. Para el inversor funcionan como un instrumento conservador y líquido, con vencimientos relativamente cortos (desde unos pocos meses hasta un par de años) y bajo riesgo de crédito por ser del BCU. Suelen usarse para estacionar pesos por períodos cortos obteniendo una tasa. No siempre es fácil para un pequeño ahorrista comprarlas directamente; muchas veces se accede a este tipo de deuda a través de fondos de inversión que las incluyen en su cartera.',
      },
      {
        heading: 'Riesgo y rendimiento',
        body: 'En renta fija hay tres riesgos principales. El de crédito: que el emisor no pague (bajísimo en un soberano con grado inversor, mayor en bonos de empresas). El de tasa: si las tasas de mercado suben, el precio de tu bono baja, y eso te afecta si vendés antes del vencimiento. Y el de moneda: un bono en dólares te expone al tipo de cambio si tus gastos son en pesos. En general, más rendimiento ofrecido implica más riesgo asumido; un bono que paga mucho más que la deuda soberana está compensando un riesgo mayor. No hay rendimiento alto sin contraparte.',
      },
      {
        heading: 'En qué se diferencia del plazo fijo',
        body: 'Ambos son conservadores, pero no iguales. El plazo fijo es un contrato con tu banco o cooperativa de intermediación financiera, con garantía de COPAB dentro de límites, y si esperás al vencimiento cobrás lo pactado sin sorpresas; su desventaja es la baja liquidez y que romperlo antes cuesta. El bono cotiza en el mercado: podés venderlo antes del vencimiento, pero a precio de mercado, que fluctúa. El bono ofrece más variedad de plazos, monedas y emisores, y potencialmente más rendimiento, a cambio de esa variación de precio y de que no tiene la garantía de depósitos. Se complementan bien dentro de una cartera.',
      },
      {
        heading: 'Cómo se accede y advertencia final',
        body: 'Se accede a la renta fija a través de corredores de bolsa y bancos autorizados, o de forma diversificada mediante fondos de inversión de renta fija, que compran muchos títulos por vos y bajan el mínimo de entrada. Verificá siempre que el intermediario esté autorizado por el BCU. Esta guía es información general con fines educativos, no asesoramiento de inversión ni legal ni tributario: los rendimientos, calificaciones, condiciones y tratamientos impositivos cambian, y tu decisión debe considerar tu situación y horizonte. Para montos importantes, consultá con un asesor financiero o un corredor de bolsa autorizado y confirmá los datos vigentes en fuentes oficiales como el BCU.',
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
        body: 'En Uruguay conviven el peso y el dólar en la vida cotidiana: los sueldos y los gastos diarios suelen ser en pesos, pero los inmuebles, los autos y muchos ahorros se piensan en dólares. Esta convivencia es cultural e histórica, marcada por episodios de inflación y crisis que erosionaron la confianza en la moneda local. Entender esto es clave: no se trata de elegir una moneda para siempre, sino de saber en qué moneda tenés tus ingresos, tus gastos y tus metas, y equilibrar en consecuencia. Ahorrar solo en dólares por costumbre, sin pensarlo, puede ser tan riesgoso como no dolarizar nada.',
      },
      {
        heading: 'Cuándo tiene sentido dolarizar',
        body: 'Tiene lógica ahorrar en dólares cuando tu objetivo está en dólares: comprar un inmueble, un auto, viajar al exterior o financiar estudios afuera. En esos casos, mantener el ahorro en la misma moneda de la meta elimina el riesgo de que el tipo de cambio te corra el objetivo. También sirve como reserva de valor de largo plazo para quien quiere reducir su exposición a la inflación en pesos. En cambio, si vas a gastar esa plata en pesos y en el corto plazo, dolarizar te agrega un riesgo de cambio que puede jugar en contra.',
      },
      {
        heading: 'El riesgo de mirar solo el dólar',
        body: 'Muchos uruguayos miran únicamente la cotización del dólar y creen que si sube, ganaron. Pero lo que importa es tu poder de compra. El dólar puede subir menos que la inflación, o quedarse quieto mientras los precios en pesos suben: ahí, tener todo en dólares te hizo perder poder adquisitivo en términos reales. Además, los dólares billete bajo el colchón no rinden nada y pierden valor por la inflación estadounidense. Fijarse solo en el número del tipo de cambio, sin pensar en qué vas a comprar con esa plata, es una de las trampas mentales más comunes del ahorrista local.',
      },
      {
        heading: 'Diversificar entre monedas',
        body: 'La respuesta rara vez es todo en dólares o todo en pesos, sino repartir. Una cartera sensata para muchos uruguayos combina pesos para los gastos y metas de corto plazo en moneda local, UI para preservar el poder de compra en pesos a mediano y largo plazo, y dólares para objetivos en esa moneda y como reserva. La UI merece atención especial: al ajustar por inflación, protege tu poder de compra en pesos sin exponerte a la volatilidad del tipo de cambio. Diversificar monedas no busca adivinar cuál va a rendir más, sino evitar que un solo movimiento (una devaluación o una inflación alta) te golpee de lleno.',
      },
      {
        heading: 'Dónde comprar los dólares',
        body: 'Si decidís dolarizar, el precio importa: la brecha entre lo que pagás al comprar y lo que recibirías al vender (el spread) varía bastante entre casas de cambio y bancos. Comparar cotizaciones antes de operar puede ahorrarte una diferencia real, sobre todo en montos grandes. Fijate en la cotización de venta (a la que el cambio te vende dólares) y desconfiá de diferencias enormes o de operaciones informales, que suman riesgo de seguridad y de billetes falsos. Comparar entre varias casas de cambio y bancos autorizados, en lugar de ir siempre a la primera, es un hábito que rinde.',
      },
      {
        heading: 'Y una vez que tenés los dólares',
        body: 'Dólares quietos en una caja de seguridad o bajo el colchón pierden valor por la inflación de Estados Unidos. Si vas a mantener ahorros en dólares por un tiempo, considerá que rindan algo: un plazo fijo en dólares (con garantía de COPAB hasta el límite vigente para depósitos en moneda extranjera, que conviene verificar en COPAB) o instrumentos conservadores en esa moneda. Recordá que esto es información general y no asesoramiento: cuánto dolarizar depende de tus ingresos, gastos y metas. Para decisiones grandes conviene un asesor financiero, y para operar, elegí siempre casas de cambio y bancos autorizados por el BCU. Podés comparar cotizaciones antes de comprar.',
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
        body: 'El interés simple gana siempre sobre el capital inicial. El interés compuesto gana también sobre los intereses ya acumulados: los intereses generan intereses. La diferencia parece menor al principio, pero con el tiempo se vuelve enorme, porque el crecimiento se acelera solo. Es la lógica de una bola de nieve que rueda cuesta abajo: cuanto más rueda, más nieve junta, y más rápido crece. Este mecanismo es el motor silencioso de casi todo en finanzas, tanto de la riqueza que se construye ahorrando como de las deudas que se descontrolan. Entenderlo cambia cómo mirás tu plata.',
      },
      {
        heading: 'Por qué el tiempo importa más que el monto',
        body: 'La variable más poderosa del interés compuesto no es cuánta plata ponés, sino cuánto tiempo la dejás crecer. Los años finales de un período largo generan mucho más que los primeros, porque la base sobre la que se calcula ya es grande. Por eso quien empieza a ahorrar joven con montos chicos suele terminar mejor que quien empieza tarde con montos mayores: el tiempo hace el trabajo pesado. La conclusión práctica es contundente: el mejor momento para empezar a ahorrar e invertir fue hace años, y el segundo mejor momento es hoy. Postergar cuesta más de lo que parece.',
      },
      {
        heading: 'Un ejemplo para verlo',
        body: 'Imaginá que apartás un monto fijo por mes y lo invertís a una tasa real razonable. En los primeros años, tu saldo se parece bastante a la suma de lo que aportaste: el interés todavía es chico. Pero a medida que pasan los años, una porción cada vez mayor de tu saldo proviene de intereses sobre intereses, no de nuevos aportes. En horizontes largos, buena parte del resultado final puede venir del crecimiento compuesto y no de lo que pusiste de tu bolsillo. Lo importante no es el número exacto, que depende de la tasa, sino entender la forma: la curva se empina con el tiempo.',
      },
      {
        heading: 'A favor: el ahorro',
        body: 'Cuando ahorrás e invertís, el interés compuesto trabaja para vos. Cada peso que aportás y no tocás sigue generando rendimiento año tras año, y esos rendimientos se suman al capital y generan más. Reinvertir en lugar de retirar las ganancias es lo que enciende el efecto: si sacás los intereses cada año, volvés al interés simple y perdés el motor. Por eso la constancia y la paciencia rinden tanto: aportar de forma sostenida y dejar que el tiempo actúe suele superar a cualquier intento de acertar el momento perfecto del mercado. El compuesto premia a quien no interrumpe el proceso.',
      },
      {
        heading: 'En contra: la deuda de tarjeta',
        body: 'El mismo mecanismo que te enriquece ahorrando te empobrece si debés. En una tarjeta de crédito o un préstamo caro, los intereses no pagados se suman al saldo y empiezan a generar más intereses: la deuda crece sobre sí misma. Pagar solo el mínimo es la trampa clásica, porque casi todo se va en intereses y el capital casi no baja, alargando la deuda por años. Acá el interés compuesto es tu enemigo. Por eso cancelar deuda cara rinde tanto: es como obtener, garantizado, el rendimiento de esa tasa. Frenar el compuesto en tu contra suele ser más urgente que activarlo a tu favor.',
      },
      {
        heading: 'La regla del 72',
        body: 'La regla del 72 es un atajo mental para estimar en cuánto tiempo se duplica una inversión con interés compuesto: dividí 72 entre la tasa anual. A una tasa del 6% anual, tu plata tarda aproximadamente 72 dividido 6, unos 12 años, en duplicarse. A una tasa del 9%, cerca de 8 años. Sirve igual para la deuda: a una tasa alta de tarjeta, tu deuda se puede duplicar en pocos años si no la pagás. No es exacta, pero es una brújula rápida y potente. Esto es información general y educativa; para decisiones concretas, considerá tu situación y consultá fuentes o asesores confiables.',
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
        body: 'La regla más útil para no caer: en finanzas, rendimiento alto y garantizado no existe. Todo rendimiento por encima de lo que paga la deuda más segura implica asumir riesgo, sin excepción. Cuando alguien te ofrece ganancias fijas, altas y sin riesgo, no descubrió un secreto: te está por estafar o no entiende lo que vende. Cuanto más redonda, urgente y libre de riesgo suene la promesa, más desconfiá. Los estafadores explotan el deseo de ganar mucho rápido y la presión de no quedarse afuera. La primera defensa es interna: si suena demasiado bueno para ser verdad, lo es.',
      },
      {
        heading: 'Esquemas Ponzi y pirámides',
        body: 'Un esquema Ponzi paga a los inversores viejos con la plata de los nuevos, no con ganancias reales. Mientras entra gente, parece funcionar y hasta paga puntualmente, lo que genera confianza y atrae a más; cuando el flujo de nuevos se frena, todo colapsa y la mayoría pierde. Las pirámides son parecidas: ganás sobre todo reclutando gente, no vendiendo algo real. Señales de alarma: rendimientos sospechosamente estables mes a mez, presión para que sumes conocidos, comisiones por traer nuevos, y explicaciones vagas sobre de dónde sale la ganancia. Si el negocio depende de que entre más gente, es insostenible por diseño.',
      },
      {
        heading: 'El cuento de la cripto fraudulenta',
        body: "La tecnología cripto puede ser legítima, pero es el terreno preferido de los estafadores porque es difícil de revertir y suena sofisticada. Estafas comunes: falsos exchanges o apps que te dejan 'ver' ganancias pero no retirar, 'asesores' que te contactan por redes o apps de citas (el llamado 'pig butchering'), tokens inventados que se desploman apenas comprás, y falsas oportunidades de 'minería' o 'staking' con retornos imposibles. Desde 2024 Uruguay tiene una ley de activos virtuales (la 20.345) que obliga a los proveedores de esos servicios a registrarse ante el BCU, pero muchas plataformas internacionales operan sin registro local: fijate si están autorizadas acá y recordá que nadie serio te va a escribir por privado para hacerte rico. Si no entendés exactamente qué estás comprando y cómo se genera el valor, no inviertas.",
      },
      {
        heading: 'Brokers y plataformas no reguladas',
        body: 'Muchas estafas operan a través de plataformas de inversión que parecen profesionales, con web pulida y app propia, pero no están autorizadas para operar en Uruguay ni en ningún lado serio. Te dejan depositar fácil y hasta ver ganancias, pero cuando querés retirar aparecen trabas, comisiones sorpresa o el sitio directamente desaparece. Antes de poner un peso, verificá que el intermediario esté autorizado. Desconfiá de plataformas sin domicilio claro, sin regulación identificable, que solo aceptan transferencias a cuentas personales o cripto, y que presionan para que deposites más para poder retirar. Esa última es una señal casi infalible de fraude.',
      },
      {
        heading: 'Cómo verificar y no ser el próximo',
        body: 'El Banco Central del Uruguay (BCU) regula el sistema financiero y publica registros de entidades autorizadas y, a veces, advertencias sobre firmas no habilitadas. Antes de invertir, chequeá que la institución figure como autorizada por el BCU; si no aparece o no lo podés confirmar, tratala como riesgo. Buscá el nombre de la plataforma junto con palabras como estafa o fraude, mirá si tiene historia real, y desconfiá de reseñas todas perfectas y recientes. Nunca decidas apurado ni presionado: la urgencia es una herramienta del estafador. Un intermediario legítimo entiende que quieras verificar y tomarte tu tiempo.',
      },
      {
        heading: 'Si ya caíste y cierre',
        body: 'Si sospechás que fuiste víctima, actuá rápido: dejá de enviar más plata (los estafadores suelen pedir un pago extra para liberar el retiro, que nunca llega), reuní todas las pruebas (mensajes, comprobantes, direcciones de billeteras) y hacé la denuncia policial correspondiente. Podés informar el caso al BCU si involucra una entidad financiera. No sientas vergüenza: estas estafas están diseñadas por profesionales para engañar a gente inteligente. Esta guía es información general y educativa, no asesoramiento legal ni financiero; ante un caso concreto, consultá con un abogado y verificá cualquier inversión en las fuentes oficiales del BCU antes de comprometer tu dinero.',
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
        body: 'Un presupuesto no es privarte de todo: es saber a dónde va tu dinero antes de que se te escape. La idea es sencilla. Anotás cuánto entra por mes (sueldo líquido, changas, alquileres) y cuánto sale, y comparás. Cuando el gasto le gana al ingreso, aparece la deuda cara: tarjeta, adelantos, clearing. Cuando sobra un poco todos los meses, aparece el ahorro. En Uruguay, donde los precios de supermercado, combustible y servicios se mueven seguido, tener el número claro te deja reaccionar rápido en vez de enterarte tarde cuando ya no llegás a fin de mes.',
      },
      {
        heading: 'El método 50/30/20 adaptado a la realidad de acá',
        body: 'Una regla conocida reparte el ingreso líquido en tres partes: alrededor de 50% para necesidades (alquiler, comida, UTE, OSE, transporte, mutualista), 30% para gustos (salidas, delivery, streaming) y 20% para ahorro y para bajar deudas. Es una guía, no una ley. Con los alquileres y la canasta de Montevideo, mucha gente arranca más cerca de 60/25/15 y está bien: lo importante es que las tres categorías existan y que el ahorro no sea siempre cero. Si estás endeudado, esa franja del 20% va primero a cancelar lo más caro antes que a invertir.',
      },
      {
        heading: 'Registrar los gastos: lo que no medís, no lo controlás',
        body: 'Durante uno o dos meses anotá todo, hasta el café y el ómnibus. No hace falta una app cara: sirve una planilla, una libreta o el resumen del débito, que hoy con la ley de inclusión financiera refleja casi todo tu consumo. Vas a descubrir los gastos hormiga (esos chicos y repetidos que sumados asustan) y las suscripciones que ni usás. Categorizá: vivienda, alimentación, transporte, salud, deudas, ocio. Con dos o tres meses de datos reales tu presupuesto deja de ser un deseo y pasa a basarse en cómo gastás de verdad.',
      },
      {
        heading: 'Ajustar a los precios uruguayos y a la inflación',
        body: 'Un presupuesto uruguayo tiene que convivir con la inflación y con gastos estacionales. En diciembre y junio entra el aguinaldo (aproximadamente medio sueldo cada vez, ya que es una porción de lo que ganaste en el semestre), pero también caen los gastos de fin de año, las vacaciones y, si tenés hijos, los útiles y la matrícula de marzo. Metelos como fondos que vas separando de a poco durante el año, no como sorpresas. Ojo también con lo que está en dólares o en unidades que se ajustan solas: la UI (unidad indexada) sigue la inflación medida por el IPC, mientras que la UR (unidad reajustable) sigue el Índice Medio de Salarios. Por eso un alquiler en UR o una cuota en UI se mueve con una base distinta a la de tu sueldo puntual, y conviene proyectarlo, no asumir que queda fijo.',
      },
      {
        heading: 'Herramientas para hacerlo sin complicarte',
        body: 'No necesitás software profesional. Una planilla con tres columnas (ingreso, gasto fijo, gasto variable) alcanza para empezar. En Cambio Uruguay tenés una calculadora de presupuesto y otra de costo de vida pensadas para acá, que te ayudan a estimar cuánto se te va según tu situación y ciudad, y a comparar con tu ingreso. La regla de oro es revisar el presupuesto una vez por mes, no armarlo una vez y olvidarlo. Cinco minutos mensuales para acomodar categorías valen más que la planilla más sofisticada abandonada en marzo. Esta guía es información general y no reemplaza el asesoramiento de un contador ni las fuentes oficiales: ante dudas concretas sobre aportes, impuestos, alquileres o deudas consultá con un profesional o en el organismo que corresponda (BPS, DGI o BCU).',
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
        body: 'Un seguro sirve para trasladar a otro un golpe que vos solo no podrías absorber. Por eso conviene ordenarlos por el tamaño del daño posible, no por la probabilidad. Lo que te fundiría (una enfermedad grave, un choque con lesionados, perder la vivienda) va primero; lo que podrías pagar de tu bolsillo (un celular, un electrodoméstico) casi nunca justifica una póliza. La pregunta útil no es si algo puede pasar, sino qué pasaría con tus finanzas si pasara. Con esa lógica, para la mayoría de las familias uruguayas el orden razonable es salud, después vehículo, después hogar y, si hay quien dependa de tu ingreso, vida.',
      },
      {
        heading: 'Salud: la mutualista y el FONASA',
        body: 'La cobertura de salud es la base. La mayoría accede a una mutualista o a ASSE a través del FONASA, el fondo al que aportás por planilla y que te habilita a elegir prestador. Si trabajás formalmente, ya estás cubierto por ese aporte; conviene entender qué incluye tu prestador, los tickets y órdenes, y si te sirve un seguro parcial privado o de emergencia móvil. Antes de contratar coberturas extra, revisá qué ya tenés por FONASA: mucha gente paga de más por prestaciones que su mutualista ya cubre.',
      },
      {
        heading: 'Vehículo: el SOA es obligatorio, terceros es lo sensato',
        body: 'Si tenés auto o moto, el SOA (Seguro Obligatorio de Automotores) es exigido por ley y cubre lesiones a las personas víctimas de un siniestro, pero no los daños materiales ni tu propio vehículo. Es un piso, no una protección completa. Por eso conviene sumar al menos una cobertura de responsabilidad civil hacia terceros, que te salva de tener que pagar de tu bolsillo el auto o la casa que dañes. El seguro contra todo riesgo tiene sentido en vehículos nuevos o de valor alto; en un auto viejo, muchas veces no compensa la prima.',
      },
      {
        heading: 'Hogar: barato para el daño que evita',
        body: 'El seguro de hogar suele ser de los más baratos en relación con lo que protege, sobre todo si sos propietario. Cubre incendio, daños por agua, fenómenos climáticos y, según la póliza, robo de contenido y responsabilidad civil frente a vecinos. Si alquilás, revisá qué exige el contrato y qué cubre el propietario, para no pagar dos veces lo mismo. Fijate bien en dos cosas: la suma asegurada (que alcance para reconstruir o reponer de verdad) y las exclusiones, que son la letra chica donde el seguro dice qué no paga.',
      },
      {
        heading: 'Vida: solo si alguien depende de tu ingreso',
        body: 'El seguro de vida no es para vos: es para quienes quedarían sin tu ingreso si faltaras. Tiene sentido claro si tenés hijos menores o una pareja que depende de lo que aportás y que quedaría descubierta. Ojo con una confusión frecuente: en Uruguay el crédito hipotecario (del BHU o de los bancos) ya suele incluir un seguro de vida sobre saldo deudor obligatorio, que cancela la deuda con el banco si el titular fallece, así que esa cuenta normalmente ya está cubierta y no hace falta duplicarla. Lo que un seguro de vida sí resuelve es sostener el nivel de vida de tu familia y otras deudas que no tengan su propia cobertura. Si vivís solo y sin dependientes ni deudas heredables, probablemente no lo necesites todavía. Distinguí el seguro temporal (paga si fallecés dentro de un plazo, más barato y directo) de los productos que mezclan ahorro e inversión, que suelen ser más caros y menos transparentes.',
      },
      {
        heading: 'Cómo comparar y no sobreasegurarte',
        body: 'Compará pólizas mirando cobertura, deducibles (lo que pagás vos antes de que entre el seguro), exclusiones y suma asegurada, no solo el precio de la prima. El Banco de Seguros del Estado y las aseguradoras privadas compiten; pedí varias cotizaciones por el mismo riesgo. Evitá duplicar coberturas que ya tenés por FONASA, por la tarjeta o por otra póliza, y no asegures cosas que podrías reponer sin drama. Esta es información general para orientarte; para decidir una cobertura concreta consultá con un corredor de seguros matriculado o directamente con la aseguradora, verificá que esté habilitada ante la Superintendencia de Servicios Financieros del BCU, y leé las condiciones antes de firmar.',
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
        body: 'Uruguay tiene un sistema jubilatorio mixto: conviven un pilar de reparto y un pilar de ahorro individual. El pilar de reparto es el BPS y funciona por solidaridad intergeneracional, es decir, los que trabajan hoy financian a los que ya están jubilados; tu jubilación por esa parte depende de tus años aportados y de tu sueldo, no de una cuenta a tu nombre. El pilar de ahorro individual es la AFAP: plata que se acumula en una cuenta tuya y se invierte para pagarte una renta al retirarte. Hasta ahí la explicación que circula en todos lados. Lo que casi nunca se aclara —y es la confusión más cara de este tema— es que el sistema sea mixto no significa que a todo el mundo le esté entrando plata a una AFAP. Cuánto va a cada pilar depende de cuándo entraste al mercado de trabajo. El artículo 22 de la Ley 20.130 arranca acotándose a "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º", vigencia que el BPS ubica el 1.º de diciembre de 2023: a esa cohorte le van 10 puntos del aporte a la solidaridad intergeneracional y 5 a su cuenta individual desde el primer peso. A quien ya estaba afiliado al BPS antes de esa fecha le siguen rigiendo los artículos 7 y 8 de la Ley 16.713 —lo dice el inciso final del propio artículo 22, que los declara "aplicables exclusivamente" a esos afiliados—, y ahí el aporte va entero al BPS hasta el tope A y sólo lo que supera ese tope entra a la AFAP, salvo que hayas hecho la opción del artículo 8, que reparte mitad y mitad hasta el tope A. Consultado en el BPS el 10 de agosto de 2026, el tope A estaba en $ 96.279. Dicho crudo: si empezaste a trabajar antes de diciembre de 2023, ganás por debajo del tope A y nunca hiciste la opción del artículo 8 —el caso de la enorme mayoría—, hoy no te está entrando nada a una AFAP.',
      },
      {
        heading: 'Qué es una AFAP',
        body: 'AFAP significa Administradora de Fondos de Ahorro Previsional. Es una empresa regulada y supervisada por el Banco Central que administra tu ahorro jubilatorio individual: recibe parte de tus aportes, los invierte y te cobra una comisión por hacerlo. En Uruguay hay varias, incluida República AFAP, ligada al Estado, y otras privadas. Vos elegís cuál, y podés cambiarte según las reglas vigentes. Al momento de retirarte, ese fondo acumulado se transforma, en general a través de una aseguradora, en una renta vitalicia que se suma a lo que te paga el BPS.',
      },
      {
        heading: 'La reforma de 2023 y la edad de retiro',
        body: 'La reforma de la seguridad social (Ley 20.130, de 2023) creó un régimen común y subió gradualmente la edad de retiro hacia los 65 años. No aplica igual a todos: se implementa por generaciones según el año de nacimiento. En términos generales, quienes nacieron antes de 1973 mantienen las reglas previas, y a partir de ahí la edad sube de a poco por cohorte hasta llegar a 65 años para los nacidos desde 1977. Hay excepciones por carreras largas o tareas de alto esfuerzo físico. Como la transición es compleja, conviene consultar tu caso puntual con el BPS.',
      },
      {
        heading: 'Qué mirar de tu AFAP',
        body: 'Esto te toca si efectivamente tenés aportes entrando a una cuenta individual: porque tu primer ingreso al mercado de trabajo fue desde diciembre de 2023, porque ganás por encima del tope A o porque hiciste la opción del artículo 8 de la Ley 16.713. Si estás en ese caso, no todas las AFAP rinden ni cobran igual. Mirá tres cosas. La comisión de administración, que es lo que te descuentan y erosiona tu ahorro año a año. La rentabilidad histórica del fondo, entendiendo que rendimientos pasados no garantizan futuros. Y el subfondo en el que estás: el sistema suele mover tu dinero de un fondo con inversiones algo más expuestas al riesgo cuando sos joven a uno más conservador cerca del retiro, para proteger lo acumulado. Tené en cuenta que, en Uruguay, buena parte de lo que administran las AFAP está colocado en títulos del Estado, incluso en el subfondo más agresivo. Revisá tus estados de cuenta y no asumas que la AFAP que te asignaron por defecto es la que más te conviene.',
      },
      {
        heading: 'Información general, dónde confirmar tu caso',
        body: 'Esto es orientación general, no asesoramiento previsional. La jubilación depende de tu historia laboral concreta, de la caja que te corresponda (BPS u otras, como la Caja de Profesionales o la Notarial) y de la transición de la reforma. Para números reales de tu situación, consultá directamente al BPS, que ofrece cálculos de tu historia laboral, y a tu AFAP para el estado de tu cuenta individual. Si tu caso es complejo, un contador o un abogado laboralista pueden ayudarte a proyectar cuándo y con cuánto te conviene retirarte.',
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
        a: 'Depende de cuándo entraste al mercado de trabajo. Si tu primer ingreso al mercado de trabajo fue a partir del 1.º de diciembre de 2023, sí: el artículo 22 de la Ley 20.130 manda 5 de los 15 puntos del aporte a tu cuenta individual desde el primer peso. Si ya estabas afiliado al BPS antes de esa fecha, te rigen los artículos 7 y 8 de la Ley 16.713: el aporte va entero al BPS hasta el tope A ($ 96.279 según el BPS al 10 de agosto de 2026) y a la AFAP sólo lo que lo supere, salvo que hayas hecho la opción del artículo 8. Por debajo del tope A y sin esa opción, no entra nada a una AFAP. Para tu caso concreto, mirá tu historia laboral en el BPS.',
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
        body: 'La jubilación que vas a cobrar suele ser menor que tu último sueldo: a eso se le llama tasa de reemplazo, y casi nunca es del cien por ciento. Si tu nivel de vida está calibrado a lo que ganás hoy, es probable que al retirarte tengas que recortar. Además, con la reforma de 2023 la edad mínima de retiro está subiendo de forma gradual desde los 60 hacia un máximo de 65 años, según el año en que naciste, así que conviene chequear con el BPS qué edad te aplica a vos. Planificar el retiro es, básicamente, achicar esa brecha con anticipación: cuanto antes empieces, menos esfuerzo mensual necesitás. Dejarlo para los cincuenta y pico obliga a ahorrar mucho más en menos tiempo.',
      },
      {
        heading: 'Ahorro voluntario complementario',
        body: 'Tu aporte jubilatorio obligatorio es un piso, no un techo. Va al BPS siempre, y a una cuenta individual en una AFAP sólo si tu caso lo activa: primer ingreso al mercado de trabajo desde diciembre de 2023, sueldo por encima del tope A o la opción del artículo 8 de la Ley 16.713. Podés sumar ahorro voluntario para el retiro por varios caminos: aportes adicionales dentro del régimen previsional cuando corresponda, y sobre todo tu propio ahorro e inversión por fuera. La lógica es armar una segunda fuente de ingresos para cuando dejes de trabajar: instrumentos de renta fija, fondos, o inversiones acordes a tu tolerancia al riesgo. Lo importante es que sea dinero destinado específicamente al largo plazo, separado del ahorro de emergencia y de los gastos corrientes, para no tentarte a usarlo antes.',
      },
      {
        heading: 'El interés compuesto premia al que empieza temprano',
        body: 'El arma más poderosa del que planifica su retiro no es ganar mucho, es el tiempo. El interés compuesto hace que los rendimientos generen a su vez más rendimientos, y ese efecto se dispara en horizontes largos. Aportar una cantidad modesta desde los veinticinco puede superar a aportar el doble desde los cuarenta y cinco, simplemente porque el dinero trabajó más años. La conclusión práctica es simple: aunque sea poco, empezá ya. La constancia mensual durante décadas vence casi siempre al aporte grande pero tardío, y te saca la presión de tener que arriesgar de más al final.',
      },
      {
        heading: 'Estimar cuánto vas a necesitar',
        body: 'Para ponerle número, arrancá por tu gasto mensual actual y pensá cómo cambiaría en el retiro: algunos gastos bajan (transporte al trabajo, hijos independizados) y otros suben (salud). Estimá cuántos años de retiro querés financiar y restá lo que proyectás recibir de jubilación; la diferencia es lo que tenés que cubrir con ahorro propio. No busques precisión de decimales: es un ejercicio para dimensionar y ajustar cada tanto. Trabajá en términos reales, descontando la inflación, y recordá que en Uruguay conviene mirar la UI para instrumentos que siguen la inflación y no confundir rendimiento nominal con poder de compra.',
      },
      {
        heading: 'Información general y próximos pasos',
        body: 'Esta es una guía educativa, no asesoramiento financiero personalizado. Para conocer tu jubilación estimada y la edad de retiro que te corresponde consultá al BPS y a tu AFAP, y para el tramo de ahorro e inversión que armes por tu cuenta considerá hablar con un asesor o contador, sobre todo por el tratamiento impositivo. En Cambio Uruguay tenés contenido sobre cómo funcionan las AFAP y sobre opciones para invertir en Uruguay que te sirven para dar los primeros pasos. Lo esencial: definí tu meta, automatizá un aporte mensual y revisá el plan una vez por año.',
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
        body: 'Para abrir una cuenta en un banco uruguayo suelen pedirte tu documento de identidad, un comprobante de domicilio reciente (una factura de UTE, OSE o similar) y datos sobre tu actividad y origen de fondos: si sos empleado, jubilado, monotributista o profesional. Este último punto es por las normas de prevención de lavado de activos, no es un capricho: el banco tiene que saber a qué te dedicás. Los extranjeros pueden necesitar documentación adicional. Con esos papeles el trámite es relativamente ágil, y varios bancos y fintech permiten iniciarlo o completarlo en forma digital desde el celular.',
        links: [
          {
            label: 'Cómo sacar gratis la constancia de domicilio',
            to: '/guias/constancia-de-domicilio-uruguay',
          },
        ],
      },
      {
        heading: 'Cuenta en pesos y cuenta en dólares',
        body: 'En Uruguay es común manejar dos monedas. La cuenta en pesos la usás para el día a día: sueldo, débito, pagos, servicios. La cuenta en dólares sirve para ahorrar o para gastos en esa moneda, algo habitual acá por costumbre y por cobertura frente a la inflación del peso. Muchos bancos te abren ambas bajo el mismo titular. Tené presente que convertir entre monedas tiene un costo por la diferencia entre la cotización de compra y de venta, y que las comisiones y mínimos pueden variar según la moneda de la cuenta.',
      },
      {
        heading: 'La cuenta gratuita de la ley de inclusión financiera',
        body: 'La ley de inclusión financiera (Ley 19.210) impulsó que exista una cuenta básica gratuita y, para quienes cobran sueldo o jubilación por esa vía, una cuenta con prestaciones sin costo: sin cargo por apertura ni mantenimiento, sin exigencia de saldo mínimo, con una cantidad de operaciones y retiros mensuales incluidos y tarjeta de débito. Si te dicen que abrir una cuenta para cobrar el sueldo tiene costo mensual, preguntá específicamente por la cuenta gratuita a la que tenés derecho. No todas las cuentas son gratis, pero esta modalidad existe por ley y muchos usuarios pagan comisiones que podrían evitar.',
      },
      {
        heading: 'Las comisiones que conviene mirar',
        body: 'El precio real de una cuenta no está en la publicidad sino en la letra de las comisiones. Fijate en el costo de mantenimiento mensual, en los cargos por operaciones que exceden las incluidas, en el retiro por cajero de otra red, en la emisión y renovación de tarjetas, y en los costos de transferencias, sobre todo a otros bancos. Pedí la grilla de tarifas antes de firmar y compará entre entidades. Dos cuentas que parecen iguales pueden costarte muy distinto según cuántas operaciones hagas por mes y de qué tipo.',
      },
      {
        heading: 'Banco tradicional o fintech: en qué se diferencian',
        body: 'El BROU y los bancos privados ofrecen la estructura más completa: sucursales, crédito, cuentas en dólares, atención presencial. Las fintech y billeteras suelen ganar en comodidad digital, apertura rápida y a veces menos comisiones, pero no siempre son bancos ni ofrecen todos los servicios ni la misma protección. Un dato clave: los depósitos en bancos están alcanzados por la garantía de la COPAB hasta ciertos límites, algo que no necesariamente cubre a una billetera. Para elegir, cruzá qué uso le vas a dar con la protección y el costo. En Cambio Uruguay tenés una comparativa de los mejores bancos que te ayuda a decidir. Esta guía es informativa y general y no sustituye el asesoramiento profesional: confirmá las condiciones vigentes con cada banco y con fuentes oficiales como el Banco Central del Uruguay antes de decidir.',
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
        body: 'Una billetera digital es una app que te deja guardar dinero, pagar, transferir y en general operar con una tarjeta prepaga asociada, sin pasar por una cuenta bancaria tradicional. En Uruguay las más conocidas son Prex y Mi Dinero, entre otras. Cargás saldo, y con ese saldo pagás en comercios, hacés giros a otras personas o comprás online. La gracia es la simplicidad: apertura rápida desde el celular, sin las exigencias de un banco. Son emisores de dinero electrónico, una figura regulada por el Banco Central, distinta de un banco aunque a veces se parezcan en la práctica.',
      },
      {
        heading: 'En qué se diferencian de un banco',
        body: 'La diferencia clave es que una billetera de dinero electrónico no es un banco: por normativa no puede tomar depósitos para prestarlos ni pagar intereses por tu saldo. Vos cargás plata y esa plata queda disponible para gastar, no invertida por la entidad. Por eso el dinero electrónico está sujeto a reglas específicas del Banco Central que buscan resguardarlo, exigiendo que la empresa mantenga esos fondos separados y respaldados en las cuentas o instrumentos que prevé la normativa vigente. La contracara: el saldo en billetera no está cubierto directamente por la garantía de depósitos de la COPAB, como sí lo está un depósito bancario. Conviene saberlo antes de dejar sumas grandes.',
      },
      {
        heading: 'Recargas, giros y tarjetas prepagas',
        body: 'Cargás la billetera por transferencia desde tu banco, en redes de cobranza, o recibiendo un giro o tu sueldo si tu empleador lo permite. Con el saldo pagás con la app o con la tarjeta prepaga física o virtual, que funciona como una tarjeta común en comercios y compras online, incluso en el exterior según la billetera. Los giros entre usuarios suelen ser inmediatos y baratos o gratuitos, lo que las hace cómodas para dividir gastos o mandar plata a familiares. Revisá siempre los límites de carga y de saldo, y qué operaciones tienen costo, porque varían entre proveedores.',
      },
      {
        heading: 'Seguridad y protección de tu dinero',
        body: 'Elegí billeteras autorizadas por el Banco Central y desconfiá de apps que prometen rendimientos o que no aclaran quién las respalda. Activá todas las protecciones que ofrezca: clave, biométrico, notificaciones de cada movimiento. Nunca compartas tu clave, el código que llega por SMS ni el token, ni siquiera con alguien que dice ser del soporte. Recordá el punto anterior: el saldo en billetera está regulado, pero no está cubierto directamente por la garantía de depósitos de la COPAB como un depósito bancario, así que no la uses como caja fuerte de tus ahorros. Para gastos y giros del día a día son ideales; para guardar sumas importantes a largo plazo, pensá en un banco.',
      },
      {
        heading: 'Para qué conviene cada una',
        body: 'Las billeteras brillan en lo cotidiano: pagar, dividir cuentas, mandar giros, comprar online sin exponer tu tarjeta bancaria, y para quienes todavía no tienen o no quieren cuenta en un banco. Son un gran primer paso hacia la vida financiera digital. No reemplazan a un banco cuando necesitás crédito, cuentas en dólares con respaldo, o guardar ahorros con la garantía de la COPAB. Muchos uruguayos usan las dos cosas: el banco para el sueldo y el ahorro, la billetera para el gasto diario y los giros. En Cambio Uruguay tenés una guía de apps de economía que compara las opciones disponibles. Esta nota es información general y puede cambiar: confirmá condiciones, límites y costos con cada proveedor y con la normativa vigente del Banco Central antes de decidir.',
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
        body: 'Casi todas las estafas financieras buscan lo mismo: que vos, con tus propias manos, les entregues tus claves o tu plata. El phishing llega por mail imitando a tu banco; el smishing, por SMS o WhatsApp con un link urgente; el cuento del tío digital es alguien que se hace pasar por un funcionario, un familiar en apuros o soporte técnico. El común denominador es la urgencia y el miedo: te apuran para que no pienses. Si un mensaje te presiona a actuar ya, a hacer clic o a pasar un código para evitar un problema, ese apuro es la señal de alarma número uno.',
      },
      {
        heading: 'Falsos préstamos y ofertas demasiado buenas',
        body: 'Otra trampa frecuente es el préstamo trucho: te ofrecen crédito fácil, sin importar el clearing, y antes de darte nada te piden un pago por adelantado como gastos, seguro o gestión. Ningún prestador serio te cobra por adelantado para otorgarte un préstamo; eso es estafa. Lo mismo con inversiones que prometen rendimientos altos garantizados y sin riesgo, o con criptomonedas y esquemas donde ganás por sumar gente. En finanzas, retorno alto sin riesgo no existe. Si la oferta parece demasiado buena para ser cierta, casi siempre lo es, y el apuro por que decidas ya confirma la sospecha.',
      },
      {
        heading: 'Verificar la entidad ante el BCU',
        body: 'Antes de darle plata o datos a una supuesta institución financiera, verificá que exista y esté habilitada. El Banco Central del Uruguay lleva registros de las entidades autorizadas a operar (bancos, financieras, emisores de dinero electrónico, casas de cambio) y publica advertencias sobre entidades no autorizadas. Si una empresa que ofrece invertir o prestar no figura entre las supervisadas, es una enorme señal de alerta. Desconfiá también de quien insiste en que le transfieras a una cuenta personal, te apura, o no te da documentación clara. Chequear en la fuente oficial toma cinco minutos y te puede ahorrar un disgusto grande.',
      },
      {
        heading: 'Tus claves y tokens no se comparten nunca',
        body: 'Grabate esta regla sin excepciones: tu contraseña, tu PIN, el código que llega por SMS y el token de tu app no se le dan a nadie, jamás, ni siquiera a alguien que llama diciendo ser de tu banco, de la policía o del soporte. Ninguna institución legítima te va a pedir esos datos por teléfono, mail o mensaje, porque no los necesita. Tampoco entres a tu banco desde links que te mandan: escribí vos la dirección o usá la app oficial. Activá el doble factor de autenticación y las notificaciones de movimientos para enterarte al instante de cualquier operación.',
      },
      {
        heading: 'Qué hacer si caíste y dónde denunciar',
        body: 'Si diste tus datos o hiciste una transferencia, actuá rápido: cada minuto cuenta. Contactá de inmediato a tu banco o billetera para intentar frenar o revertir la operación y bloquear tarjetas y accesos, cambiá todas las claves comprometidas y hacé la denuncia policial. Guardá todas las pruebas: capturas, mensajes, comprobantes. Tené en cuenta que en Uruguay la recuperación del dinero no está garantizada, y que en muchos fraudes donde el titular entregó sus claves la responsabilidad es discutida, así que no cuentes con un reintegro automático. Esta es información general y no sustituye asesoramiento profesional; en Cambio Uruguay tenés una guía específica sobre estafas, y para reclamos formales podés recurrir a la Justicia y a los canales oficiales del BCU.',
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
        body: 'Salís del liceo sabiendo resolver ecuaciones pero nadie te explicó cómo armar un presupuesto, qué es el clearing o por qué una cuota en muchos pagos puede terminar costando el doble. La educación financiera no es para volverte rico ni para especular: es para no cometer errores caros al principio, cuando menos margen tenés. La buena noticia es que las bases son pocas y sencillas, y aprenderlas temprano vale oro por el tiempo que tenés por delante. Empezá por lo simple y en orden: primero ordenar y ahorrar, mucho después invertir. Educación antes que especulación, siempre.',
      },
      {
        heading: 'Presupuesto y ahorro: los cimientos',
        body: 'Todo arranca por saber cuánto entra y cuánto sale. Anotá tus ingresos y gastos un par de meses y vas a ver a dónde se te va la plata, casi siempre en gastos chicos y repetidos. La meta es que todos los meses quede algo, aunque sea poco, y que ese algo tenga destino: un fondo de emergencia equivalente a varios meses de tus gastos básicos, para que un imprevisto no te empuje a endeudarte. Págate a vos primero: apenas cobrás, separá el ahorro antes de gastar el resto. Automatizarlo funciona mejor que confiar en la fuerza de voluntad a fin de mes.',
      },
      {
        heading: 'Evitar la deuda mala y cuidar tu historial',
        body: 'No toda deuda es mala, pero la deuda de consumo cara sí lo es: financiar salidas, ropa o el celular en muchas cuotas, o entrar en el saldo de la tarjeta, te hace pagar intereses altísimos por cosas que ya consumiste. Distinguí la deuda que construye (estudiar, una herramienta de trabajo) de la que solo adelanta un gusto. Y cuidá tu historial: en Uruguay conviven el Clearing de Informes, un registro privado gestionado por una empresa (no por el Estado) que anota incumplimientos, y la Central de Riesgos Crediticios del Banco Central, que es otra cosa: la base pública donde quedan registrados los deudores del sistema financiero regulado con su categoría de riesgo. No son lo mismo, pero quedar mal registrado en cualquiera de las dos te cierra puertas para créditos futuros, incluso el hipotecario.',
      },
      {
        heading: 'Primeros pasos para invertir, con los pies en la tierra',
        body: 'Invertir recién tiene sentido cuando ya tenés tus gastos bajo control, sin deudas caras y con un fondo de emergencia. Antes de eso, invertir es construir sobre arena. Cuando llegue el momento, empezá entendiendo lo básico: qué es el riesgo, por qué a mayor rendimiento prometido mayor riesgo, y por qué el interés compuesto premia al que empieza temprano y sostiene en el tiempo. Desconfiá de lo que promete ganancias rápidas y seguras; eso no existe y suele ser estafa. En Uruguay hay instrumentos accesibles en pesos, en UI y en dólares; informate bien antes de poner un peso y nunca inviertas algo que no entendés.',
      },
      {
        heading: 'Recursos gratuitos y sin fines de lucro',
        body: 'No hace falta pagar cursos caros para aprender. El Banco Central del Uruguay ofrece programas y materiales de educación financiera gratuitos, y el BPS informa sobre aportes y previsión. Muchas bibliotecas, la propia UdelaR y organizaciones civiles publican contenido serio y sin costo. Desconfiá de gurús que cobran fortunas por fórmulas mágicas para hacerte rico: los que de verdad saben te enseñan a pensar, no te venden atajos. En Cambio Uruguay tenés calculadoras y guías pensadas para el país que podés usar gratis. Esta es información general y educativa; para decisiones importantes, buscá fuentes oficiales o un profesional matriculado.',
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
        body: 'Cuando comprás en AliExpress y te lo mandan "puerta a puerta", la compra entra a Uruguay por el régimen de envíos postales internacionales, el mismo camino de cualquier compra personal sin fines comerciales. Ese régimen se reescribió en 2026 (Ley 20.446, Decreto 50/026 y la Resolución General DNA 09/2026), así que muchas "reglas" que todavía circulan en foros quedaron viejas. La idea central es simple: para cada envío elegís entre usar tu franquicia anual o pagar el régimen simplificado, y son caminos alternativos, nunca se combinan en un mismo paquete.',
      },
      {
        heading: 'Tu paquete llega por correo no exprés (y eso ya no cambia el impuesto)',
        body: 'El envío estándar o gratis de AliExpress no viaja por un courier privado: llega como envío postal no exprés y te lo entrega el Correo Uruguayo. Lo reconocés por el número de seguimiento, de dos letras + nueve números + dos letras, tipo RJ284204981CN; los exprés son solo los EMS y empiezan con E, como EC123456789US. Hasta el 30 de abril de 2026 esa diferencia era carísima: la franquicia se cortaba en USD 50 por envío en el correo no exprés y en USD 200 en el exprés (artículos 3 y 4 del Decreto 356/014), y por eso se llenó de casos de gente con franquicia disponible a la que igual le cobraron el 60%. Ese decreto quedó derogado por el artículo 19 del Decreto 50/026: desde el 1.º de mayo de 2026 hay un solo régimen para el Correo y para los couriers, con tope anual de USD 800 y sin tope por envío. La tabla oficial del MEF ubica esos USD 50 y USD 200 en la columna "hasta 30/04/2026".',
        links: [
          { label: 'Franquicia y aduana: los topes de hoy', to: '/franquicia-aduana-uruguay' },
        ],
      },
      {
        heading: 'Ojo con la página del Correo: todavía publica el tope viejo',
        body: 'Acá está la trampa que sigue viva. La página del Correo Uruguayo donde declarás tu compra ("Cómo declarar su compra u obsequio") dice en su paso 3 que si el envío llega por correo no exprés solo podés ampararte en la franquicia hasta USD 50, y hasta USD 200 si es EMS. Dos párrafos después, en el paso 4, dice que podés gestionar vos el pago siempre que la mercadería no supere los USD 800: se contradice sola. La página de "Encomiendas Postales" de la Aduana, de octubre de 2025, repite lo mismo y agrega un mínimo de USD 10 que también quedó viejo. Si al declarar el sistema no te ofrece la franquicia por superar los USD 50, no lo pagues resignado: reclamá citando el Decreto 50/026 y la guía del MEF del 24 de abril de 2026, ante la Aduana (info@aduanas.gub.uy) y ante el Correo (0800 2108 o WhatsApp 098 01 2108).',
        links: [
          { label: 'Qué hacer si te retienen el paquete', to: '/problemas-con-la-aduana-uruguay' },
        ],
      },
      {
        heading: 'La franquicia anual: USD 800, hasta 3 envíos y 20 kg',
        body: 'La franquicia te permite traer hasta USD 800 acumulados por año calendario, repartidos en un máximo de 3 envíos, con un tope de 20 kg por envío. Lo que entra en la franquicia queda exento de aranceles de importación. Como es un cupo anual y limitado a tres usos, conviene administrarlo: no te conviene "quemar" un envío de franquicia en una compra de USD 15 si después vas a querer traer algo más caro. Ese valor de USD 800 y los tres envíos salen del Decreto 50/026 (arts. 3 y 4); el tope de 20 kg también.',
      },
      {
        heading: 'Ojo: el "USD 200 sin impuestos" es solo para EE.UU.',
        body: 'Este es el malentendido más caro con AliExpress. La exoneración de IVA de hasta USD 200 por envío existe, pero es un beneficio del acuerdo comercial con Estados Unidos (TIFA, Ley 18.761): aplica a compras cuyo origen es EE.UU., no a compras de China. AliExpress despacha mayormente desde China, así que tu compra, aunque uses la franquicia y quede exenta de aranceles, en principio no goza de esa exoneración de IVA. Por eso no asumas que "hasta 200 dólares no pago nada": esa frase vale para Amazon con origen EE.UU., no para AliExpress.',
      },
      {
        heading: 'Si no usás la franquicia: 60% del valor, mínimo USD 20',
        body: 'El envío que no entra por franquicia paga el régimen simplificado: una tasa única del 60% sobre el valor de la compra, con un pago mínimo de USD 20 por envío (Ley 20.446 art. 627). Es un cálculo directo: valor × 0,60, y si eso da menos de USD 20, pagás USD 20. Ese mínimo es por envío, no por compra, y no baja porque el producto sea barato: en un paquete de USD 15 el impuesto es más caro que la mercadería. Sumale además el flete y los cargos del transportista, que se facturan aparte.',
      },
      {
        heading: 'AliExpress parte tu pedido: un tracking, una declaración, un mínimo',
        body: 'Esta es la trampa que más plata cuesta y no aparece en ninguna guía oficial. AliExpress no consolida: cada tienda y cada depósito despacha por su cuenta, así que un carrito con tres productos puede salir en tres paquetes con tres números de seguimiento, e incluso mezclar en un mismo paquete productos de dos órdenes distintas. Del lado uruguayo, Aduana y Correo trabajan por envío físico: una declaración por tracking, un mínimo de USD 20 por tracking y, si los amparás en franquicia, un uso de franquicia por tracking. Una compra de USD 40 partida en tres paquetes puede terminar pagando USD 60 de impuesto más tres gestiones del Correo, o consumir de una sola vez los tres envíos de franquicia del año. Antes de pagar el carrito fijate en cuántos envíos se divide; si un paquete te llega mezclando productos de dos órdenes, declarás el valor de lo que viene en ESE envío, con las facturas que lo respalden.',
        links: [
          {
            label: 'Cómo se declara cada paquete',
            to: '/declarar-compra-exterior-uruguay',
          },
        ],
      },
      {
        heading: 'El impuesto no es lo único: la gestión del Correo',
        body: 'Cuando el paquete lo trae el Correo Uruguayo, arriba del tributo hay un cargo administrativo publicado por el propio Correo (el precio de "transferencia de los montos recaudados e información a DNA"): USD 1,50 más el 5% del impuesto si declarás antes de que el envío llegue al país, y USD 5 más el 5% si lo registrás cuando ya arribó, siempre dentro de los 10 días de emitida la notificación de retención. Si elegís franquicia, ese 5% no se aplica. Qué se cobra entre el día 11 y el día 30 no está publicado, y pasados los 30 días el envío se declara en "abandono no infraccional", así que no dejes correr el plazo: consultá al 0800 2108. Declarar antes del arribo es la diferencia entre USD 1,50 y USD 5 de base, y no cuesta nada más que hacerlo a tiempo.',
      },
      {
        heading: 'La cuenta real de un paquete de USD 19,15',
        body: 'Un caso concreto de agosto de 2026: dos compras de AliExpress llegaron partidas en tres paquetes, uno de ellos mezclando un producto de cada orden. El comprador sumó los valores de lo que venía en ese paquete —USD 19,15—, lo declaró con el envío ya retenido y Ahíva le mostró "Pendiente USD 26,00", más que el propio producto. No era un error del sistema: 19,15 × 60% da 11,49, menos que el mínimo, así que la prestación única es USD 20; el Correo suma USD 5 por declarar con el paquete ya arribado y USD 1 más, que es el 5% del impuesto. Veinte más cinco más uno: USD 26,00 exactos. Declarándolo antes de que llegara habrían sido USD 22,50, y amparándolo en franquicia el impuesto habría sido el IVA de 22% sobre 19,15 —unos USD 4,21— más USD 1,50 de gestión, aunque a costa de quemar uno de los tres envíos del año en un paquete de USD 19. Una advertencia sobre esa última cuenta: hay compradores que reportan que les cobraron igual el piso de USD 20 estando en franquicia. La ley pone ese mínimo en la prestación única (Ley 20.446 art. 627), no en el IVA de la franquicia, así que si te pasa pedí el detalle de la liquidación antes de pagar.',
        links: [
          {
            label: 'Calculá tu caso con la gestión incluida',
            to: '/herramientas/calculadora-impuestos-importacion',
          },
        ],
      },
      {
        heading: 'Cómo pasarlo a franquicia antes de pagar (y en cuánto queda)',
        body: 'Mientras el pago figure pendiente la declaración no está cerrada: en el listado de Ahíva, la fila del envío ofrece "Editar" y "Borrar" junto a "Pagar impuestos y gestiones". Editar y marcar franquicia es el camino para corregir un envío que se declaró sin ella, y al elegirla el sistema te va a pedir el medio de pago, que en las compras es obligatorio. Para que te la acepten tenés que cumplir el artículo 4 del Decreto 50/026: persona física mayor de edad, uso personal sin fines comerciales, y comprador, titular del medio de pago y destinatario la misma persona; más el envío dentro de los 20 kg, saldo disponible en los USD 800 del año y alguno de los 3 envíos sin usar. Sobre el paquete de USD 19,15 la cuenta queda así: la franquicia exime de aranceles pero no del IVA porque el origen es China, así que 22% sobre 19,15 son USD 4,21, y la gestión del Correo pasa a ser el cargo base sin el 5% (USD 5 si el paquete ya está retenido, USD 1,50 si llegaste antes): USD 9,21 en lugar de USD 26. Dos avisos: si el formulario te niega la franquicia diciendo que el correo no exprés llega hasta USD 50, ese tope está derogado desde el 1.º de mayo de 2026 y corresponde reclamar; y si ya pagaste, ninguna fuente oficial publica un mecanismo para recalcular o devolver, así que el único camino es el reclamo ante el Correo (0800 2108, declaracionenvios@correo.com.uy) y la Aduana (info@aduanas.gub.uy), sin garantía. Antes de hacerlo pensá si te conviene: en este caso la franquicia ahorra unos USD 17 y te quema uno de los tres envíos del año, mientras que esa misma ficha en una compra de USD 800 ahorra cientos.',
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
        body: 'El valor que se mira para la franquicia y para los umbrales es el total de la factura de compra: el precio del producto más cualquier concepto que el vendedor agregue en esa misma factura (por ejemplo, el envío que cobra AliExpress). El Correo aclara que el flete y el seguro cuentan si figuran en el comprobante de compra; el flete que te cobra un courier por separado, no. Si el envío supera los USD 800 o los 20 kg, ya no entra en franquicia ni en el régimen simplificado: pasa al régimen general y ahí sí necesitás despachante. Una advertencia útil: hay páginas oficiales que todavía hablan de un mínimo de USD 10 o de un tope de USD 200 por envío; eso era el Decreto 356/014, derogado. El único USD 200 que sigue vigente es otra cosa: el techo de la exoneración de IVA para compras de origen estadounidense.',
      },
      {
        heading: 'Estimá el costo antes de pagar',
        body: 'Antes de confirmar el carrito, hacé la cuenta completa: producto + envío del vendedor + impuesto (franquicia o 60%) + flete y cargos del courier. Muchas veces una compra que parecía baratísima deja de convenir una vez cargados todos los costos, sobre todo frente a algo similar que conseguís en plaza. Para no hacerlo a mano, usá nuestra calculadora de impuestos de importación y el carrito de importación: ingresás el valor, elegís si aplicás franquicia y ves el costo total estimado. Son valores de referencia; verificá siempre las condiciones vigentes con Aduanas y con tu courier antes de comprar.',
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
        a: 'La franquicia anual es de USD 800 acumulados por año calendario, en un máximo de 3 envíos y hasta 20 kg cada uno (Decreto 50/026). Lo que entra en la franquicia queda exento de aranceles de importación. Ahora bien, "exento de aranceles" no siempre es "no pago nada": la exoneración de IVA de hasta USD 200 aplica a compras de origen EE.UU., no a China, así que una compra de AliExpress dentro de la franquicia puede igual tributar IVA. A los impuestos sumale siempre el flete y los cargos del courier.',
      },
      {
        q: '¿Por qué a AliExpress no le aplica la exoneración de USD 200?',
        a: 'Porque esa exoneración de IVA sale del acuerdo comercial con Estados Unidos (TIFA, Ley 18.761) y beneficia a las compras de origen EE.UU. de hasta USD 200 de factura. AliExpress despacha mayormente desde China, así que ese beneficio no le corresponde. Es un error común creer que "hasta 200 dólares no se paga nada" en cualquier compra: esa regla es para EE.UU. (típicamente Amazon), no para las plataformas chinas.',
      },
      {
        q: '¿Conviene dividir la compra en varios paquetes chicos?',
        a: 'Casi nunca. El régimen simplificado tiene un mínimo de USD 20 por envío, así que fraccionar multiplica ese piso y, además, gastás más envíos de franquicia (solo tenés 3 al año). Y si el vendedor te manda una misma compra en varios paquetes, la Aduana exige una declaración por cada uno aunque compartan factura. Salvo que te acerques al tope de 20 kg o de USD 800, suele convenir juntar todo en un mismo envío. Hacé la cuenta con la calculadora antes de decidir.',
      },
      {
        q: 'Declaré USD 19,15 y el Correo me reclama USD 26. ¿Está bien?',
        a: 'Sí, y la cuenta cierra al centavo. Sin franquicia el envío paga la prestación única: 60% de 19,15 son 11,49, por debajo del mínimo, así que el tributo es USD 20. Encima va el cargo administrativo del Correo: USD 5 por declarar con el paquete ya arribado (dentro de los 10 días de la notificación de retención) más el 5% del impuesto, que sobre 20 es USD 1. Total USD 26. Si lo hubieras declarado antes del arribo serían USD 22,50. El mínimo de USD 20 es por envío y no baja porque el producto valga menos: en compras chicas el impuesto puede superar a la mercadería, y esa es la razón por la que a mucha gente "no le cierra" el número.',
      },
      {
        q: 'AliExpress mandó mi pedido en tres paquetes distintos. ¿Cómo lo declaro?',
        a: 'Uno por uno: se declara por número de seguimiento, y cada tracking es un envío para todos los efectos. Eso significa una declaración, un mínimo de USD 20 y, si usás franquicia, un uso de franquicia por cada paquete. AliExpress no consolida paquetes —cada tienda y cada depósito despacha por su cuenta— y puede incluso mezclar en un mismo paquete productos de dos órdenes distintas. En ese caso declarás el valor de lo que efectivamente viene en ese envío, respaldado con las facturas de ambas órdenes; no declares el total de las compras, porque estarías pagando de más. Guardá capturas del detalle de cada pedido: son lo que te sirve si el Correo o la Aduana te piden respaldo.',
      },
      {
        q: 'Declaré sin franquicia por error. ¿Puedo cambiarlo y cuánto pagaría?',
        a: 'Si todavía no pagaste, sí: mientras el pago figura pendiente, el listado de Ahíva ofrece "Editar" y "Borrar" en la fila del envío, y al marcar franquicia el sistema te pide el medio de pago. Tenés que cumplir los requisitos del artículo 4 del Decreto 50/026 —persona física mayor de edad, uso personal, y comprador, titular del pago y destinatario la misma persona—, tener saldo en los USD 800 del año y alguno de los 3 envíos libre. Sobre un paquete de USD 19,15 desde China la franquicia no exime del IVA (esa exoneración es solo para EE.UU. hasta USD 200): pagarías 22% de 19,15, unos USD 4,21, más la gestión sin el 5% adicional, o sea USD 9,21 con el paquete retenido y USD 5,71 si hubieras declarado antes del arribo. Si ya pagaste, ninguna fuente oficial publica un mecanismo de recálculo o devolución: queda el reclamo ante el Correo (0800 2108) y la Aduana (info@aduanas.gub.uy), sin garantía. Y pensalo dos veces: cambiarlo te ahorra unos USD 17 pero gasta uno de los tres envíos del año.',
      },
      {
        q: '¿Cuánto cobra el Correo Uruguayo además del impuesto?',
        a: 'El Correo publica su cargo administrativo: USD 1,50 más el 5% del impuesto abonado si declarás antes de que el envío llegue a Uruguay, y USD 5 más el 5% si registrás el paquete cuando ya arribó, siempre dentro de los 10 días de emitida la notificación de retención. Si elegiste franquicia, no se aplica ese 5%. Qué se cobra entre el día 11 y el día 30 no está publicado y a los 30 días el envío pasa a "abandono no infraccional": si se te venció el plazo, llamá al 0800 2108 antes de que corran. No es un impuesto sino el precio del servicio del operador, así que un courier privado cobra en su lugar su propia gestión, según su tarifario.',
      },
      {
        q: '¿Por qué mi paquete figura "RETENIDO" si ya lo declaré?',
        a: 'Porque no usaste la franquicia. El instructivo del Correo lo dice en su paso 4: si no la elegís, igual tenés que cargar toda la información de la compra y el envío queda retenido hasta que pagues; cuando el paquete se asigna al depósito de retención te llega la notificación por correo electrónico para abonar los tributos y liberarlo. O sea que "retenido" no significa que hiciste algo mal ni que la Aduana te marcó: es el recorrido normal de todo envío que paga la prestación única. Distinto es que te lo retengan por documentación, valor o contenido, que es otro problema.',
      },
      {
        q: 'Me llegó por el Correo y no me deja usar la franquicia porque supera USD 50. ¿Es correcto?',
        a: 'No, ya no. Ese tope de USD 50 para el correo no exprés era el artículo 3 del Decreto 356/014, derogado por el artículo 19 del Decreto 50/026 con efecto desde el 1.º de mayo de 2026. Hoy la modalidad no cambia nada: el decreto regula por igual a los operadores postales "públicos o privados", y la guía del MEF dice textualmente que el tope de USD 800 "no es un tope por compra". El problema es que la página del Correo donde declarás todavía publica el límite viejo. Si el formulario te lo niega, reclamá ante la Aduana (info@aduanas.gub.uy, 2915 0007) y ante el Correo (0800 2108) citando el Decreto 50/026 y la guía del MEF del 24 de abril de 2026. Guardá capturas: si el envío queda retenido, el reclamo se hace con la documentación en mano.',
      },
      {
        q: '¿Puedo declarar mi compra de AliExpress como obsequio para no pagar?',
        a: 'No. La exoneración de obsequio familiar existe (artículo 3 del Decreto 50/026) y exime de todo tributo, pero exige que el envío sea no comercial entre las partes, remitido y consignado por personas físicas, con mercadería en cantidades razonables para uso personal. Una compra a una tienda no encuadra, y declarar mal el valor o el origen tiene sanción propia: la Ley 20.446 (art. 632) prevé una multa del doble de los tributos que correspondían, y la reincidencia dentro de los 12 meses te deja fuera del régimen por un año. Además, en las compras te piden el medio de pago; en los obsequios no, y esa diferencia es justamente lo que la Aduana mira.',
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
        body: 'Comprar en Amazon y traerlo por courier tiene una ventaja concreta frente a las plataformas chinas: como el origen suele ser Estados Unidos, aplica la exoneración de IVA que Uruguay acordó con EE.UU. (TIFA, Ley 18.761). Por eso, para una misma plata, una compra de Amazon puede salir bastante más barata "puesta en Uruguay" que la misma de AliExpress. El régimen es el reescrito en 2026 (Ley 20.446, Decreto 50/026, Resolución General DNA 09/2026): elegís entre tu franquicia anual o el régimen simplificado, nunca los dos en un mismo paquete.',
      },
      {
        heading: 'La exoneración de USD 200: todo o nada',
        body: 'Las compras de origen EE.UU. de hasta USD 200 de valor de factura quedan exoneradas de IVA. El detalle que hay que tener clarísimo es que es todo o nada: si tu factura da USD 201, no pagás IVA "solo por el excedente", pagás IVA sobre el total. Por eso, si tu compra está en el borde, conviene ajustarla para no cruzar los USD 200. Y ojo con un mito muy repetido: ese USD 200 es el umbral de la exoneración de IVA, no un "tope por envío". No existe un límite de USD 200 por paquete; eso era el viejo Decreto 356/014, derogado.',
      },
      {
        heading: 'Qué valor cuenta: el total de la factura',
        body: 'El valor que se mira para el umbral de USD 200 y para la franquicia es el total de la factura de compra: el precio del producto, el sales tax que te cobre Amazon y cualquier envío que figure en esa misma factura. Lo que el courier te factura aparte por el flete no entra en ese valor. Es un punto clave para no cruzar los USD 200 sin querer: sumá bien todos los conceptos que Amazon incluye en tu comprobante antes de confirmar.',
      },
      {
        heading: 'La franquicia anual y cuándo te conviene',
        body: 'Además de la exoneración de EE.UU., tenés la franquicia anual de USD 800 en hasta 3 envíos por año calendario, con tope de 20 kg por envío, exenta de aranceles. Para una compra de EE.UU. de hasta USD 200, la franquicia combinada con la exoneración de IVA hace que el impuesto sea mínimo o nulo (te queda el costo del courier). Si tu compra supera los USD 200 pero no los USD 800, podés usar la franquicia igual: te ahorrás aranceles, pero pagás IVA sobre el total. Y por encima de USD 800 el envío pasa al régimen general, que es una importación formal.',
      },
      {
        heading: 'Desde febrero de 2027: el vendedor registrado',
        body: 'A partir del 1.º de febrero de 2027, para mantener la exoneración de IVA en envíos elegibles de EE.UU. de hasta US$ 200, el emisor de la factura (el vendedor o la plataforma, no el courier) deberá estar registrado ante la Aduana. Así lo confirma su página de Envíos Postales Internacionales, consultada el 23 de noviembre de 2026. Hasta esa fecha el registro no es exigible para esa exoneración; siguen vigentes las demás condiciones. Cuando se exija, un vendedor no registrado hará que el envío pague IVA aunque no supere US$ 200. Tu courier puede pedir el alta de un vendedor que falta y la Aduana publica la lista de registrados: revisala antes de comprar.',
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
        body: 'Antes de comprar, sumá todo: producto + sales tax + envío de Amazon + impuesto que corresponda + flete y cargos del courier. Nuestra calculadora de impuestos de importación y el carrito de importación te dan el costo total estimado. Una recomendación honesta: hay dos páginas oficiales que te van a confirmar números que ya no rigen. La de "Encomiendas Postales" de Aduanas menciona un mínimo de USD 10 y un tope de USD 200 por envío, y la del Correo Uruguayo para declarar tu compra todavía dice que la franquicia se corta en USD 50 si el envío llega por correo no exprés y en USD 200 si es EMS. Las dos describen el Decreto 356/014, derogado por el artículo 19 del Decreto 50/026 desde el 1.º de mayo de 2026. Verificá siempre con la normativa vigente y con tu courier.',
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
        a: 'Para el impuesto, no: desde mayo de 2026 el Decreto 50/026 regula por igual los envíos de los operadores postales "públicos o privados", así que el Correo Uruguayo y un courier privado comparten régimen, tope anual y contador de franquicia. Hay una letra chica que conviene tener en el radar igual: el texto del acuerdo con Estados Unidos (TIFA) habla de "envíos de entrega rápida" en el artículo que fija los USD 200, aunque la Aduana viene aplicando la exoneración a todo envío de origen estadounidense sin distinguir modalidad. Nadie lo discutió formalmente, pero si comprás cerca del umbral y te lo mandan por correo común, sabelo. Y cuidado con la página del Correo para declarar: todavía publica los topes por modalidad del decreto derogado.',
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
        body: 'La pregunta de moda en los foros es "¿cuál es la mejor tarjeta de crédito?", y la respuesta honesta es que depende de cómo gastás. Una tarjeta con excelentes descuentos en supermercados no le sirve a quien casi no cocina; un programa de millas es oro para quien viaja y trasto para quien no. Antes de mirar rankings, mirá tu propio consumo: dónde se te va la plata cada mes (súper, combustible, gastronomía, online, viajes). La tarjeta que más te conviene es la que devuelve beneficios justo ahí.',
      },
      {
        heading: 'Los cinco factores que definen el beneficio real',
        body: 'Para comparar tarjetas sin marearte, mirá cinco cosas. Primero, la red de descuentos: qué comercios y qué días te descuentan, porque en Uruguay ese suele ser el beneficio que más plata devuelve en el día a día. Segundo, la acumulación: cuántos puntos, millas o cashback ganás por peso gastado, traducido a valor real. Tercero, el canje: qué podés canjear y qué tan fácil y conveniente es (un punto que no podés usar no vale nada). Cuarto, el costo: el cargo anual y de mantenimiento frente a lo que devuelve. Y quinto, la flexibilidad: si los puntos vencen, si se transfieren y qué opciones de uso tenés.',
      },
      {
        heading: 'La red de descuentos pesa más que la letra chica del programa',
        body: 'En la práctica, para el consumo cotidiano el descuento directo en la caja rinde más que acumular puntos que después cuesta canjear. Los bancos y emisores en Uruguay arman calendarios de descuentos por día y por rubro (súper tal día, gastronomía otro, combustible otro). Si sos ordenado y comprás el día que toca, esos descuentos superan fácil a cualquier programa de puntos. Fijate que los descuentos sean en comercios donde realmente comprás y que no tengan topes tan bajos que los vuelvan simbólicos.',
      },
      {
        heading: 'El costo anual: el beneficio tiene que superarlo',
        body: 'Muchas tarjetas premium prometen beneficios espectaculares pero cobran un cargo anual alto. La cuenta es simple: sumá en un año lo que realmente vas a usar en descuentos y canjes, y restale el costo anual y de mantenimiento. Si el neto es negativo o apenas positivo, esa tarjeta "de beneficios" no te conviene. Para muchos perfiles, una tarjeta gratuita o barata con buenos descuentos de súper y combustible rinde más que una premium cara. No pagues por beneficios que no vas a aprovechar.',
      },
      {
        heading: 'Cómo usar nuestro ranking para decidir',
        body: 'Para no comparar de memoria, en Cambio Uruguay tenemos un ranking de tarjetas de crédito que puntúa cada programa con una rúbrica transparente: acumulación, red de descuentos, canje, costo, flexibilidad y cobertura, con un puntaje calculado (no puesto a dedo) para que sea auditable. Entrá, ordená por la dimensión que más te importa según tu consumo y quedate con dos o tres candidatas. Después confirmá las condiciones vigentes directamente con el emisor antes de pedirla: los beneficios cambian seguido y conviene chequear la letra chica actual.',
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
        a: 'No hay una sola mejor para todos: depende de cómo gastás. Si tu gasto fuerte es supermercado y combustible, priorizá la red de descuentos por día; si viajás, un programa de millas; si querés simplicidad, cashback. Mirá los cinco factores —red de descuentos, acumulación, canje, costo anual y flexibilidad— y elegí la que devuelve beneficios justo donde vos gastás. Nuestro ranking de tarjetas te ayuda a comparar con una rúbrica transparente.',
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
        body: 'Los programas de beneficios de tarjeta suelen premiarte de tres maneras: cashback (te devuelven un porcentaje de lo gastado, en plata o crédito en el resumen), millas (puntos que canjeás por pasajes o productos de viaje) y puntos genéricos (canjeables por un catálogo, gift cards o descuentos). No son mejores ni peores en abstracto: rinden distinto según cómo y cuánto gastes. Entender la diferencia te evita elegir un programa vistoso que en tu caso concreto devuelve poco.',
      },
      {
        heading: 'El cashback: simple y predecible',
        body: 'El cashback es el más transparente: sabés exactamente cuánto te vuelve, porque es un porcentaje de lo que gastás, sin que tengas que "adivinar" el valor de un punto. Es ideal para quien quiere algo sencillo y sin vueltas, y para quien no viaja lo suficiente como para exprimir un programa de millas. Su límite es que rara vez es el que más devuelve para el gran gastador: los porcentajes de cashback suelen ser modestos y a veces tienen topes mensuales. Pero como referencia, si no querés hacer cálculos, el cashback casi siempre es una elección segura.',
      },
      {
        heading: 'Millas y puntos: valen lo que valga el canje',
        body: 'Acá está la trampa que hace que mucha gente pierda plata sin darse cuenta. Un punto o una milla no tienen un valor fijo: valen lo que consigas al canjearlos. El mismo punto puede rendir el doble canjeado por un pasaje que por una licuadora del catálogo. Para saber si un programa de millas te conviene, calculá el valor por punto: dividí lo que te cuesta en plata aquello que canjeás entre la cantidad de puntos que gastaste. Si ese valor por punto es bueno y vas a viajar, las millas pueden ganarle lejos al cashback. Si no, terminás juntando puntos que canjeás mal o que se vencen.',
      },
      {
        heading: 'A quién le conviene cada uno',
        body: 'Como regla práctica: si viajás con cierta frecuencia y sabés canjear en pasajes, las millas suelen rendir más. Si gastás mucho y sos ordenado para canjear bien, un buen programa de puntos puede convenir. Y si querés simplicidad, no viajás tanto o preferís no depender de catálogos y vencimientos, el cashback es lo más eficiente por esfuerzo. Muchos terminan con dos tarjetas: una de cashback para el gasto diario y otra de millas para grandes compras o viajes. Lo importante es no elegir por el marketing sino por tu patrón real de gasto.',
      },
      {
        heading: 'Los errores que hacen perder los beneficios',
        body: 'Tres errores tiran a la basura los beneficios de tarjeta. Uno: dejar vencer los puntos o millas por no usarlos a tiempo; fijate siempre el vencimiento. Dos: canjear por lo primero que aparece en el catálogo, que suele ser el peor valor por punto. Y tres —el más caro de todos— financiar el gasto en el saldo de la tarjeta para "acumular más": los intereses del saldo son altísimos y se comen cualquier beneficio muchas veces. La regla de oro es que los beneficios solo valen la pena si pagás el resumen completo cada mes. Si arrastrás saldo, ningún cashback ni milla compensa lo que pagás de interés.',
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
        a: 'Depende de tu perfil. El cashback es simple y predecible, ideal si querés algo sin vueltas y no viajás tanto. Las millas suelen rendir más si viajás y sabés canjear en pasajes. Los puntos genéricos convienen si gastás mucho y canjeás con buen valor. Un punto o una milla valen lo que valga el canje, así que calculá el valor por punto antes de decidir; si no querés hacer cuentas, el cashback casi siempre es una elección segura.',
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
        body: 'La tarjeta de débito descuenta directo de tu cuenta: gastás lo que tenés, sin deuda ni intereses. La tarjeta de crédito te presta: comprás ahora y pagás en el resumen del mes siguiente, y si no pagás el total, te cobran intereses. Esa es la diferencia que ordena todo lo demás. El débito te ata al presupuesto real (no podés gastar lo que no tenés); el crédito te da aire y beneficios, pero también la puerta a endeudarte si lo usás mal. Ninguna es "mejor" en abstracto: sirven para cosas distintas.',
      },
      {
        heading: 'Lo bueno del crédito: financiación gratis y beneficios',
        body: 'Usada con disciplina, la tarjeta de crédito tiene dos ventajas reales. Una es la financiación sin interés dentro del período: entre que comprás y que vence el resumen pasan varias semanas en las que usaste el dinero del banco gratis, siempre que pagues el total. La otra son los beneficios: descuentos por día, cuotas sin recargo en algunos comercios, puntos, millas o cashback, que el débito no suele dar en la misma medida. La condición para que todo esto valga es una sola: pagar el resumen completo cada mes. Si arrastrás saldo, los intereses borran cualquier beneficio.',
      },
      {
        heading: 'Lo bueno del débito: presupuesto y la rebaja de IVA',
        body: 'El débito tiene su propia fortaleza: te obliga a gastar solo lo que tenés, que es la mejor defensa contra endeudarte. Y suma un beneficio que mucha gente ignora: por la Ley 19.210 de inclusión financiera, los pagos con tarjeta de débito y otros medios electrónicos tienen una rebaja de IVA respecto de pagar en efectivo. El detalle del descuento fue cambiando con el tiempo, así que conviene verificar el porcentaje vigente, pero la lógica se mantiene: pagar con débito puede salir un poco más barato que pagar en efectivo. Para el gasto cotidiano de quien quiere ordenarse, el débito es una gran herramienta.',
      },
      {
        heading: 'Protección ante fraude: no son iguales',
        body: 'Si te clonan o usan la tarjeta sin autorización, el crédito suele dejarte mejor parado: como la plata todavía no salió de tu cuenta, tenés margen para desconocer el consumo antes de pagar el resumen. Con el débito, en cambio, el dinero ya se fue de tu cuenta y recuperarlo puede ser más lento y trabajoso. En cualquiera de los dos casos, ante un consumo que no reconocés, avisá de inmediato al emisor y dejá el reclamo por escrito. Para compras online en sitios que no conocés, mucha gente prefiere el crédito justamente por ese margen, o usa una tarjeta prepaga con poco saldo para acotar el riesgo.',
      },
      {
        heading: 'La regla práctica para usar cada una',
        body: 'Una guía sencilla: usá débito para el gasto corriente y para cuando quieras respetar el presupuesto a rajatabla; usá crédito para aprovechar descuentos, cuotas sin recargo y beneficios, siempre que puedas pagar el total del resumen. Evitá el crédito para gastos que no vas a poder cubrir el mes que viene: ahí empieza la bola de nieve del saldo. Y sea cual sea la que uses, controlá los movimientos seguido: detectar a tiempo un consumo raro es la mejor protección. Esta es información general; para tu caso, mirá las condiciones de tu banco y tu propia capacidad de pago.',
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
        body: 'La reforma de la seguridad social (Ley 20.130, aprobada en 2023) crea un Sistema Previsional Común: un conjunto de reglas parejas para calcular las jubilaciones de las distintas cajas —BPS, Caja Bancaria, Caja Notarial, Caja de Jubilaciones de Profesionales Universitarios y los retiros policial y militar—, que hasta ahora funcionaban con criterios diferentes. La lógica de fondo es que la gente vive más años y el sistema anterior se volvía difícil de financiar, así que la reforma sube de a poco la edad de retiro y unifica la forma de calcular la prestación. No cambia todo de golpe ni para todos: se aplica por generaciones y con una transición larga.',
      },
      {
        heading: 'La edad de retiro sube, pero por generación',
        body: 'El cambio más comentado es la edad mínima para jubilarse, que se mueve hacia los 65 años, pero no aplica igual a todos. Quienes nacieron antes de 1973 mantienen el régimen anterior: 60 años de edad y 30 de servicios. Para los nacidos entre 1973 y 1976 la edad mínima sube de a un año por año de nacimiento: 61 años para los de 1973, 62 para los de 1974, 63 para los de 1975 y 64 para los de 1976. Y desde los nacidos en 1977 en adelante rige la nueva edad de 65 años. Hay excepciones para carreras largas y para tareas de alto desgaste físico, que pueden permitir retirarse antes.',
      },
      {
        heading: 'El régimen mixto: para quién pasó a ser obligatorio de verdad',
        body: 'Acá está el titular que más se repite mal. Sí, la reforma vuelve el régimen mixto obligatorio desde el primer peso —una parte del aporte al pilar de reparto o solidaridad (el BPS, donde los que trabajan financian a los jubilados de hoy) y otra a un pilar de ahorro individual en una AFAP, una cuenta a tu nombre que se invierte—, pero sólo para una cohorte. El artículo 22 de la Ley 20.130 empieza acotándose a "las personas cuyo primer ingreso al mercado de trabajo ocurra a partir de la vigencia prevista en el numeral 4) del artículo 6º", vigencia que el BPS ubica el 1.º de diciembre de 2023. A esa gente le van 10 puntos a solidaridad intergeneracional y 5 a la cuenta individual, gane lo que gane. Para el resto no cambió nada: el inciso final de ese mismo artículo 22 deja los artículos 7 y 8 de la Ley 16.713 "aplicables exclusivamente a los afiliados al Banco de Previsión Social" que ya estaban comprendidos en sus Títulos I a IV antes de esa fecha. Ahí la combinación sigue dependiendo del nivel de ingreso: sin la opción del artículo 8, el aporte va entero al BPS hasta el tope A ($ 96.279 según el BPS al 10 de agosto de 2026) y a la AFAP sólo lo que lo supere, así que a quien gana por debajo del tope A no le entra nada a una AFAP. Un matiz que sí alcanza a los afiliados viejos: si después del 1.º de diciembre de 2023 ingresás por primera vez a una actividad amparada por otra caja, el artículo 22 te rige en esa nueva actividad. Tu jubilación final suma lo que te pague el BPS por el pilar de reparto y, si tenés ahorro acumulado, la renta que ese ahorro financie.',
      },
      {
        heading: 'Cómo se calcula la jubilación ahora',
        body: 'La reforma también cambia la fórmula. El sueldo básico jubilatorio pasa a calcularse como el promedio de tus 20 años de mejores ingresos actualizados, y la tasa de reemplazo se arma sumando alrededor de 1,5% por cada año de trabajo aportado. Como el pasaje del régimen anterior al nuevo es gradual, quienes queden en el período de transición —en términos generales, quienes configuren la causal jubilatoria entre 2033 y 2043— tendrán una jubilación calculada con una regla de proporcionalidad que combina las reglas anteriores con las nuevas. Es un cálculo complejo y muy dependiente de tu historia laboral concreta.',
      },
      {
        heading: 'Qué hacer con esta información',
        body: 'Esto es orientación general, no asesoramiento previsional: la reforma es larga y llena de excepciones, y tu situación depende de tu año de nacimiento, tu caja y tu historia de aportes. Para saber a qué edad podés jubilarte y con cuánto, lo más seguro es pedir tu historia laboral y una proyección en el BPS (o en la caja que te corresponda), y revisar el estado de tu cuenta en tu AFAP. Si tu caso es complejo —cambios de caja, años trabajados en el exterior, tareas especiales—, un contador o un abogado laboralista puede ayudarte a ubicar tu mejor momento para retirarte.',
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
        a: 'Depende de cuándo empezaste a trabajar. Si tu primer ingreso al mercado de trabajo fue a partir del 1.º de diciembre de 2023, sí: el artículo 22 de la Ley 20.130 manda 5 de los 15 puntos del aporte a una cuenta individual desde el primer peso, y lo único que elegís es qué AFAP la administra. Si ya estabas afiliado al BPS antes de esa fecha, no: el inciso final de ese artículo deja vigentes para vos los artículos 7 y 8 de la Ley 16.713, con lo cual el aporte va entero al BPS hasta el tope A y a la AFAP sólo el excedente, salvo que hayas hecho la opción del artículo 8. Ganando por debajo del tope A y sin esa opción, hoy no te entra nada a una AFAP.',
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
        body: 'Antes de comparar comisiones conviene descartar la pregunta previa, porque el aporte a una AFAP no es obligatorio para todos. El reparto que manda 5 de los 15 puntos a la cuenta individual desde el primer peso es el del artículo 22 de la Ley 20.130, y ese artículo se acota a quienes tuvieron su primer ingreso al mercado de trabajo a partir del 1.º de diciembre de 2023. A quien ya estaba afiliado al BPS antes de esa fecha le rigen los artículos 7 y 8 de la Ley 16.713: el aporte va entero al BPS hasta el tope A ($ 96.279 según el BPS al 10 de agosto de 2026) y a la AFAP sólo lo que lo supere, salvo que haya hecho la opción del artículo 8, que reparte mitad y mitad hasta el tope A. Si ganás por debajo del tope A, empezaste antes de diciembre de 2023 y nunca hiciste esa opción, no entra nada a una AFAP y esta comparación no te mueve la aguja todavía. Ahora bien, si sí tenés cuenta individual, cuál AFAP la administra no es un detalle: de eso dependen la comisión que te descuentan y cómo se invierte tu plata durante décadas. Muchos quedan en la AFAP que les asignaron por defecto al empezar a trabajar y nunca la revisan, y pequeñas diferencias de comisión o de rendimiento sostenidas treinta o cuarenta años terminan pesando bastante en cuánto vas a cobrar.',
      },
      {
        heading: 'Qué AFAP hay y quién las controla',
        body: 'AFAP significa Administradora de Fondos de Ahorro Previsional. En Uruguay hay varias, entre ellas República AFAP, vinculada al Estado, y otras privadas. Todas están reguladas y supervisadas por el Banco Central del Uruguay, que fija reglas comunes de inversión e información. Eso no quiere decir que rindan o cobren igual: compiten en comisión, en atención y en resultados, y por eso conviene compararlas en lugar de asumir que son todas lo mismo.',
      },
      {
        heading: 'Las tres cosas que conviene comparar',
        body: 'Mirá tres puntos. Primero, la comisión de administración: es lo que te descuentan y erosiona tu ahorro año a año, así que a igualdad de todo lo demás, menor comisión es mejor. Segundo, la rentabilidad histórica del fondo, teniendo claro que los rendimientos pasados no garantizan los futuros. Tercero, el subfondo en el que estás: el sistema suele mover tu dinero de un fondo con inversiones algo más expuestas al riesgo cuando sos joven a uno más conservador cerca del retiro, para proteger lo acumulado. Tené presente que, en Uruguay, buena parte de lo que administran las AFAP está colocado en títulos del Estado, incluso en el subfondo más agresivo.',
      },
      {
        heading: 'Cómo y cuándo cambiarte',
        body: 'Cambiarte de AFAP es un trámite gratuito que hacés vos, pero no se puede a cada rato: hay límites de frecuencia y, en algunos casos, una permanencia mínima antes de poder moverte de nuevo. Las condiciones exactas pueden variar, así que confirmá las reglas vigentes en la AFAP a la que querés pasarte o en el BPS antes de iniciar el trámite. Y no te cambies por impulso ni por un regalo de bienvenida: lo que de verdad mueve tu jubilación es la comisión y el rendimiento de mediano plazo, no una promoción puntual.',
      },
      {
        heading: 'Información general y próximos pasos',
        body: 'Esta es una guía informativa, no asesoramiento previsional. Revisá tus estados de cuenta, compará las comisiones y rentabilidades publicadas y, si tenés dudas sobre qué subfondo te conviene según tu edad, consultá en tu AFAP o con un asesor. Lo esencial: si tenés aportes entrando, no dejes ese ahorro en piloto automático sólo porque no elegiste vos que se hiciera, porque la AFAP que te asignaron por defecto no es necesariamente la que más te conviene.',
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
        a: 'Depende de tu cohorte. Si tu primer ingreso al mercado de trabajo fue a partir del 1.º de diciembre de 2023, el artículo 22 de la Ley 20.130 manda parte de tu aporte a una cuenta individual desde el primer peso: lo único que elegís es cuál AFAP la administra, y si nunca la elegiste es probable que te hayan asignado una por defecto. Si ya estabas afiliado al BPS antes de esa fecha, te rigen los artículos 7 y 8 de la Ley 16.713: por debajo del tope A y sin la opción del artículo 8 no entra nada a una AFAP, porque el aporte jubilatorio va entero al BPS hasta el tope A.',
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
        body: 'Comprar, tener y operar criptomonedas en Uruguay es legal, pero conviene arrancar con dos ideas claras. Una: las criptomonedas (Bitcoin, USDT, Ethereum) no son moneda de curso legal —la única es el peso—, así que son activos, no dinero, y nadie está obligado a aceptarlas como pago. Dos: desde la Ley 20.345 de activos virtuales, los proveedores de servicios cripto (los PSAV: exchanges, plataformas, custodios) quedaron bajo la supervisión del Banco Central del Uruguay. Antes de elegir dónde comprar, fijate si la plataforma está registrada como PSAV ante el BCU: es la señal de que opera dentro del marco local.',
      },
      {
        heading: 'Las tres formas de comprar',
        body: 'Hay tres caminos habituales. El primero es un exchange local registrado como PSAV: comprás con transferencia, giro o efectivo en pesos y tenés soporte en el país. El segundo es un exchange internacional grande, elegido por su liquidez y variedad; muchos uruguayos los usan aunque no estén registrados localmente, y ahí operás bajo sus términos internacionales. El tercero es el P2P (persona a persona) dentro de esas plataformas: comprás directamente a otro usuario que acepta transferencia bancaria o redes de cobranza en pesos. Cada vía tiene su equilibrio entre comodidad, costo y respaldo.',
      },
      {
        heading: 'El paso a paso',
        body: 'En general el proceso es parecido: te registrás y hacés la verificación de identidad (KYC), que la normativa de prevención de lavado exige; cargás fondos por el método que ofrezca la plataforma (transferencia, tarjeta, efectivo o P2P); elegís la cripto y confirmás la compra; y la recibís en tu cuenta. Prestá atención al costo real, que no es solo la comisión visible sino también el spread entre el precio de compra y de venta, y a los cargos por pagar con tarjeta, que suelen ser más altos que por transferencia.',
      },
      {
        heading: 'Dónde guardar lo que comprás',
        body: 'Una vez que comprás, tus cripto pueden quedar en la wallet del exchange (custodia de terceros: cómodo, pero dependés de esa plataforma) o pasarlas a una wallet propia (autocustodia: vos controlás las claves). La frase que se repite en el ambiente, "not your keys, not your coins", apunta a esto: si no tenés las claves, en el fondo confiás en un tercero. La autocustodia te da control, pero también responsabilidad total: si perdés tu frase de recuperación (seed phrase), no hay soporte que te devuelva los fondos. Para montos chicos, la wallet del exchange alcanza; para montos importantes, mucha gente prefiere la autocustodia.',
      },
      {
        heading: 'Costos, riesgos y estafas',
        body: 'Más allá de la operativa, tené presente que la cripto es volátil —su precio puede subir o bajar fuerte en poco tiempo— y que es terreno fértil para estafas: promesas de rendimiento fijo, "gurús del trading" que multiplican tu plata, falsos soportes que te piden la frase de recuperación. Ninguna plataforma seria te pide tu seed phrase. Usá plataformas con trayectoria, desconfiá de lo que suena demasiado bueno para ser verdad y no pongas plata que no puedas perder.',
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
        body: `El Salario Mínimo Nacional (SMN) es ${smnPesos(smnEnero27.mensual)} por mes desde el 1.º de enero de 2027, 3,6 % más, y ${smnPesos(smnJulio27.mensual)} desde el 1.º de julio de 2027, 3,2 % más. Hasta el 31 de diciembre de 2026 rige el valor anterior, ${smnPesos(smnJulio26.mensual)}. Lo fija el Decreto 333/026, publicado en el Diario Oficial el 23 de diciembre de 2026. Es el piso legal de un sueldo por la jornada completa en Uruguay. Para quien cobra por día o por hora, el mismo decreto manda dividir el mensual entre 25 y entre 200: desde enero de 2027 son ${smnPesos(smnEnero27.jornal)} por jornal y ${smnPesos(smnEnero27.hora)} la hora. En la última columna está lo que queda en mano, sin hijos ni cónyuge a cargo, con las tasas de aportes de 2026.`,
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
        body: 'El SMN es un mínimo nacional y general, pero no es el sueldo mínimo que te corresponde en la mayoría de los trabajos. Casi todas las actividades tienen, además, un salario mínimo por categoría fijado en los Consejos de Salarios, que suele ser bastante más alto que el SMN y depende del sector y de tu tarea. Es decir: si trabajás en un rubro con convenio, tu piso real es el de tu categoría, no el SMN. El Salario Mínimo Nacional funciona más como referencia legal y base de algunos cálculos que como el sueldo típico de mercado.',
      },
      {
        heading: 'Cómo y cuándo se ajusta',
        body: 'El valor lo fija el Poder Ejecutivo por decreto, normalmente una vez al año a partir de enero, y a veces con un segundo ajuste a mitad de año, como en 2026 y en 2027. La idea del ajuste es acompañar la inflación y recuperar poder de compra. Como es un número que cambia, cualquier monto que veas conviene chequearlo contra la última actualización del MTSS antes de usarlo para una cuenta concreta.',
      },
      {
        heading: 'Qué te descuentan a nivel del mínimo',
        body: 'Un sueldo al nivel del SMN igual tiene descuentos: el aporte jubilatorio personal, de tasa 15% sobre el nominal, más el FONASA para la cobertura de salud y el pequeño aporte al Fondo de Reconversión Laboral. Dónde termina ese aporte jubilatorio depende de cuándo empezaste a trabajar, y conviene tenerlo claro porque la respuesta más difundida es la que le toca a menos gente. Si tu primer ingreso al mercado de trabajo fue anterior al 1.º de diciembre de 2023 —o sea, casi todo el mundo— y seguís en el BPS, estás bajo la Ley 16.713: a un sueldo de este tamaño, muy por debajo del tope A, el aporte jubilatorio va entero al BPS y no entra nada a una AFAP, salvo que tengas hecha la opción del artículo 8, que manda la mitad a la cuenta individual. El reparto de 10 puntos a la solidaridad intergeneracional y 5 al ahorro individual es el del Sistema Previsional Común de la Ley 20.130 (art. 22), y ese artículo se aplica sólo a quienes tuvieron su primer ingreso al mercado de trabajo desde la vigencia del régimen, que el BPS ubica en diciembre de 2023. La excepción está en el mismo artículo: si después de esa fecha ingresás por primera vez a una actividad de otra caja, en esa nueva actividad sí te rige el art. 22. Lo que no pagás es IRPF, porque a ese nivel tu ingreso queda por debajo del mínimo no imponible, que arranca en 7 BPC mensuales (con la BPC de 2026 en $ 6.864, son unos $ 48.048). Para ver cómo queda tu líquido según tu nominal, podés usar nuestra calculadora de sueldo líquido.',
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
        a: 'No: a ese nivel el ingreso está por debajo del mínimo no imponible de 7 BPC, así que no genera IRPF. Sí se aporta a la seguridad social y al FONASA. Ojo con un detalle: a dónde va el aporte jubilatorio personal, de tasa 15%, depende de cuándo entraste a trabajar. Si tu primer ingreso al mercado de trabajo fue antes de diciembre de 2023 y seguís en el BPS, te rige la Ley 16.713 y a este nivel de sueldo —muy por debajo del tope A— el aporte va entero al BPS, salvo que tengas hecha la opción del artículo 8, que manda la mitad a la AFAP. El reparto de 10 puntos a solidaridad intergeneracional y 5 a tu cuenta individual es el del Sistema Previsional Común de la Ley 20.130 (art. 22), y alcanza sólo a quienes entraron al mercado de trabajo por primera vez desde la vigencia de ese régimen, más a quienes, viniendo de antes, ingresen después por primera vez a una actividad de otra caja.',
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
        body: 'El monotributo es un régimen pensado para emprendimientos de reducida dimensión que unifica, en un único pago mensual a BPS, los aportes a la seguridad social y los impuestos nacionales (Ley 18.083). En lugar de liquidar IVA e impuestos por separado, pagás una cuota fija y quedás al día. Es la puerta de entrada más simple para formalizar un pequeño negocio: una feria, una venta de comida, un oficio o un emprendimiento que recién arranca y le vende sobre todo al consumidor final.',
      },
      {
        heading: 'Los topes 2026: hasta cuánto podés facturar',
        body: 'El monotributo tiene límites de facturación. En 2026, un monotributista unipersonal puede facturar hasta 183.000 UI al año (unos $ 1.175.537), y una sociedad de hecho de dos socios hasta 305.000 UI (unos $ 1.959.229), con un tope de activos de 152.500 UI (unos $ 979.614). Los topes se fijan en Unidades Indexadas, que se mantienen estables, y su equivalente en pesos se actualiza cada año. Si superás esos límites, ya no podés seguir en monotributo y tenés que pasar a otro régimen, típicamente una empresa unipersonal.',
      },
      {
        heading: 'Cuánto se paga',
        body: 'La cuota mensual es un monto fijo que publica el BPS y que incluye tus aportes jubilatorios; podés sumar la cobertura de salud (FONASA) para vos y tu familia. Para quienes recién arrancan existe una escala gradual, con reducción de aportes en los primeros años (Ley 19.942), que abarata el costo al principio. La ventaja es la previsibilidad: sabés cuánto pagás por mes y no manejás IVA en tus ventas. La contracara es que, al no discriminar IVA, no siempre servís para clientes que necesitan descontarlo.',
      },
      {
        heading: 'El Monotributo Social MIDES',
        body: 'Aparte del monotributo común existe el Monotributo Social MIDES (Ley 18.874), pensado para personas u hogares en situación de vulnerabilidad que encaran un emprendimiento. Maneja los mismos topes de ingresos que el monotributo común, pero se distingue por dos cosas: la elegibilidad es restringida —hay que estar en situación de vulnerabilidad y contar con la autorización previa del MIDES— y la escala de aportes reducidos es más larga (paga 25% el primer año, 50% el segundo, 75% el tercero y recién 100% a partir del cuarto), lo que lo hace más barato al arrancar. Si estás empezando desde una situación económica difícil, conviene consultar en el BPS o el MIDES si calificás antes de inscribirte en el monotributo común.',
      },
      {
        heading: 'Monotributo o unipersonal: cuándo conviene cada uno',
        body: 'A grandes rasgos, el monotributo conviene cuando facturás poco, le vendés sobre todo a consumidores finales y valorás la simplicidad y el costo bajo. La empresa unipersonal conviene cuando superás los topes, cuando tus clientes necesitan que les factures con IVA, o cuando tu actividad no encaja en el monotributo. Muchos arrancan en monotributo y pasan a unipersonal cuando el negocio crece. Para comparar tu caso concreto con números, mirá nuestra página de qué empresa abrir. Esta guía es informativa; ante la duda, consultá con un contador o directamente en BPS y DGI.',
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
        body: 'Una empresa unipersonal es una persona física que realiza una actividad económica por cuenta propia. Es la forma más simple y barata de formalizarse para emprender o facturar como profesional, y por eso es muy común entre freelancers, oficios y pequeños comercios. Su gran contra es que no separa tu patrimonio del de la empresa: respondés por las deudas del negocio con tus bienes personales. Si tu actividad tiene riesgo o pensás crecer bastante, quizás convenga evaluar una SAS o una SRL, que sí limitan la responsabilidad.',
      },
      {
        heading: 'El paso a paso para abrirla',
        body: 'Abrir una unipersonal implica inscribirte en la Dirección General Impositiva (DGI) y en el BPS. Obtenés tu número de RUT, definís tu actividad y giro, y quedás habilitado para emitir comprobantes. Hoy la facturación es electrónica, así que vas a necesitar habilitarte como emisor de comprobantes fiscales electrónicos (e-ticket y e-factura). El trámite es relativamente ágil y muchos lo hacen con la ayuda de un contador, que además te orienta sobre el régimen impositivo que más te conviene.',
      },
      {
        heading: 'Los impuestos: el régimen de pequeña empresa (Literal E)',
        body: 'Si tus ingresos son chicos, entrás en el régimen de pequeña empresa, conocido como Literal E: quedás exonerado de IRAE y pagás un IVA mínimo mensual fijo (en 2026, $ 5.910, con una rebaja los dos primeros años: $ 1.478 el primero y $ 2.955 el segundo). Si documentás todo por e-factura, ese IVA mínimo pasa a ser el menor entre la cuota fija y el 3,3% de lo que facturás. Podés estar en Literal E mientras tus ingresos anuales no superen 305.000 UI (unos $ 1.959.229 en 2026). Un detalle fino: para servicios personales puros, el encuadre en Literal E está en tensión con la norma, así que conviene confirmarlo con un contador.',
      },
      {
        heading: 'Qué pasa si crecés',
        body: 'Si superás el tope del Literal E, dejás de pagar el IVA mínimo y pasás al régimen general: IRAE al 25% (sobre la renta ficta o real) e IVA común sobre tus ventas. Ese cambio no es en sí mismo malo —significa que estás facturando más—, pero implica más obligaciones contables, por lo que ahí un contador deja de ser opcional. Conviene tener esto en el radar desde el arranque para no llevarte una sorpresa el año en que el negocio despega.',
      },
      {
        heading: 'Unipersonal, monotributo o sociedad: cómo decidir',
        body: 'La unipersonal compite sobre todo con el monotributo (más simple y barato, pero con topes más bajos y sin IVA) y con las sociedades como la SAS o la SRL (más caras de mantener, pero con responsabilidad limitada). La regla práctica: monotributo si facturás poco y le vendés a consumidores; unipersonal si necesitás dar IVA o superaste el monotributo; sociedad si querés proteger tu patrimonio o tener socios. Para ver los números de cada opción según tu ingreso, usá nuestra página de qué empresa abrir. Esta guía es informativa y no reemplaza el asesoramiento de un contador.',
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
        body: 'En Uruguay no se puede emitir una factura válida "a título personal" sin más: para facturar necesitás estar inscripto en un régimen, y para un freelancer las dos puertas de entrada son el monotributo o la empresa unipersonal. El monotributo es más simple y barato para montos chicos; la unipersonal permite facturar más y manejar IVA. Elegir bien el régimen es el primer paso, porque de eso dependen cuánto pagás y a qué clientes les podés facturar.',
      },
      {
        heading: 'Cómo se emite una factura hoy',
        body: 'Cómo emitís la factura depende de tu régimen. Si sos contribuyente de IVA —por ejemplo, una empresa unipersonal— tenés que emitir comprobantes fiscales electrónicos (CFE): e-tickets a consumidor final y e-facturas a otras empresas, para lo que necesitás un certificado electrónico y una herramienta de emisión, que puede ser un software de facturación o un servicio tercerizado. Los monotributistas, en cambio, están exceptuados de la facturación electrónica: pueden seguir emitiendo boletas o facturas en papel y no precisan certificado. En cualquier caso, guardá siempre tus comprobantes: son tu respaldo ante la DGI y lo que te van a pedir tus clientes empresa.',
      },
      {
        heading: 'Facturarle a un cliente del exterior',
        body: 'Cobrar de afuera es una de las grandes ventajas del trabajo freelance, y también genera dudas. La exportación de servicios tiene un tratamiento de IVA distinto al de una venta local —habitualmente no lleva IVA uruguayo—, pero las condiciones dependen del tipo de servicio y de dónde se aprovecha, así que conviene confirmar tu caso con un contador. En lo operativo, vas a cobrar en dólares y después convertir o mantener según te convenga; para el detalle impositivo de trabajar para clientes del exterior tenemos una guía específica.',
      },
      {
        heading: 'Qué impuestos pagás según el régimen',
        body: 'Si estás en monotributo, tu pago es único y previsible: la cuota mensual cubre aportes e impuestos nacionales, sin liquidar IVA por venta. Si estás en unipersonal, en el régimen de pequeña empresa (Literal E) pagás un IVA mínimo mensual y quedás exento de IRAE mientras no superes el tope; por encima, pasás al IVA general y al IRAE. En ambos casos aportás a BPS como titular. Tener claro qué te toca evita sustos con la DGI y te ayuda a poner bien el precio de tu trabajo.',
      },
      {
        heading: 'Errores comunes al empezar a facturar',
        body: 'Los tropiezos típicos son: trabajar sin factura y que un cliente te la termine exigiendo; mezclar la plata del negocio con la personal, lo que complica llevar la cuenta; no guardar los comprobantes; y no considerar los impuestos al fijar el precio, para después descubrir que el margen era menor de lo que parecía. Formalizarte desde el arranque, aunque sea en monotributo, te evita casi todos. Esta guía es informativa; para armar bien tu esquema, sobre todo si facturás al exterior o crecés rápido, consultá con un contador.',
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
        body: 'Una hora extra es toda la que trabajás por encima del límite horario que te corresponde. Y en Uruguay ese límite es doble: hay un tope diario de 8 horas, que rige para todas las actividades, y un tope semanal que cambia según el sector: 48 horas en la industria y 44 en el comercio. Superar cualquiera de los dos ya genera horas extra, de forma independiente: si un día trabajás 10 horas, esas 2 horas son extra aunque en la semana no llegues a las 44 o 48; y a la inversa, podés generar extra por pasarte del tope semanal aun cumpliendo 8 horas diarias. El tope de 8 horas nace de la Ley 5.350 de 1915 (la histórica «ley de las ocho horas»); las 44 horas del comercio están fijadas por el Decreto-Ley 14.320 de 1974 (una norma con fuerza de ley, no un simple decreto). Ojo con un punto que casi nadie mira: si tu convenio del Consejo de Salarios fija una jornada menor —por ejemplo 6 horas—, la hora extra se cuenta a partir de ese tope convencional, no de las 8. Siempre conviene mirar primero el convenio de tu rama.',
      },
      {
        heading: 'Cuánto se paga: 100% en días hábiles, 150% en descanso o feriado',
        body: 'Acá está el corazón del tema, y donde más se equivocan tanto empleadores como trabajadores. La Ley 15.996 (de 1988, reglamentada por el Decreto 550/989) fija dos recargos según cuándo se trabaje la hora extra. En día hábil, la hora extra se paga con 100% de recargo sobre el valor de la hora simple: es decir, cada hora extra vale el doble de una hora común. En día de descanso semanal o feriado, el recargo es del 150%: la hora vale dos veces y media la hora normal. Ese 150% no se suma al 100%, lo reemplaza. Son pisos mínimos legales: el convenio colectivo de tu sector puede fijar recargos más altos, nunca más bajos. Y el recargo de la hora extra en feriado es un rubro distinto del jornal del feriado en sí, así que en un feriado trabajado pueden convivir varias partidas. Si en tu recibo las horas extra aparecen pagadas «al valor normal» o sin recargo, algo está mal.',
      },
      {
        heading: 'Cómo se calcula el valor de tu hora extra',
        body: 'El método que se usa en la práctica es sencillo. Para un trabajador mensual: se toma el sueldo nominal y se divide entre 30 para obtener el jornal diario, y ese jornal se divide entre las horas de la jornada (8, o las que corresponda) para obtener el valor de la hora simple; sobre ese valor se aplica el recargo del 100% o del 150%. Para un jornalero, se parte directamente de su valor hora. Una aclaración honesta: ese divisor «entre 30» es un criterio de práctica y doctrina, muy extendido (lo usa hasta el PIT-CNT como principio general), pero no es una fórmula que la ley imponga con esas palabras, y puede variar según lo que fije el convenio de tu rama. Lo que sí está en la norma es el recargo y la jornada de referencia. Un dato que suele olvidarse: las horas extra también inciden en tu licencia y salario vacacional. El Decreto 550/989 (arts. 12 a 14) manda promediar las horas extra del año y computarlas en el jornal de licencia, así que trabajar horas extra durante el año engrosa después esas partidas.',
      },
      {
        heading: 'Es un derecho irrenunciable: no se puede «arreglar» no cobrarlas',
        body: 'Esta es la parte que conviene tener clarísima. Si las horas se trabajaron, el empleador está obligado a pagarlas, y el trabajador no puede renunciar válidamente a cobrarlas. La obligación nace por el solo hecho de haber trabajado por encima del límite, incluso sin una autorización formal previa: si el empleador las pidió, las consintió o simplemente las toleró, se pagan. Por eso los pactos de «sueldo global que ya incluye todo» o de «acá no se cobran horas extra» no tienen valor para tapar el recargo: la irrenunciabilidad de los derechos laborales es un principio de orden público, respaldado por la protección constitucional del trabajo (Constitución, art. 54). Distinto es una transacción al terminar el vínculo, sobre créditos dudosos y con requisitos: eso la ley lo admite. Pero renunciar de antemano a cobrar horas que realmente hiciste, no. Para el que supervisa, la lección es la misma en espejo: que un empleado reclame sus horas extra no es una «complicación» ni un capricho, es ejercer un derecho, y la respuesta correcta —y más barata— es verificar los registros y pagar lo que se deba.',
      },
      {
        heading: 'Quiénes quedan afuera y los descansos que hay que respetar',
        body: 'No todo el mundo cobra horas extra: el Decreto 611/980 deja fuera de la limitación de la jornada —y por lo tanto del cobro de extras— a algunas categorías, como el personal superior o de dirección, los profesionales de alta especialización y los viajantes, vendedores de plaza y cobradores que trabajan fuera del establecimiento. Para el resto, además del pago, hay límites pensados para proteger la salud: en la práctica el Ministerio de Trabajo maneja como referencia un máximo del orden de 8 horas extra semanales con consentimiento del trabajador (un criterio administrativo, no un número literal de la ley), y por encima habría que pedir autorización. Y pase lo que pase deben respetarse los descansos: el descanso intermedio dentro de la jornada (como mínimo media hora) y el descanso semanal de la Ley 7.318 (24 horas seguidas en la industria, 36 en el comercio). Las horas extra no pueden usarse para borrar esos descansos.',
      },
      {
        heading: 'Cómo se prueba y qué pasa si no te las pagan',
        body: 'La prueba es clave, y acá el sistema tiende a proteger al trabajador cuando el empleador no cumple con su deber de registrar. El empleador está obligado a llevar la documentación de control —hoy la Planilla de Trabajo Unificada se registra ante el BPS (Decreto 278/017), más el registro de horario y los recibos con detalle—, todo bajo la fiscalización del MTSS y de la Inspección General del Trabajo (IGTSS). En un juicio, el trabajador primero tiene que acreditar que hizo horas extra; probado eso, la carga de demostrar cuántas fueron recae sobre el empleador, porque es quien debe tener los registros. Si los tiene y no los muestra, los tribunales tienden a estarse, dentro de lo razonable, al número que denuncia el trabajador (así lo reafirmó la Suprema Corte en la Sentencia 117/2026). Si no te pagan, tenés dos vías: la administrativa, denunciando ante la IGTSS, que puede multar al empleador (de 1 a 150 jornales por trabajador afectado, Ley 15.903 art. 289); y la judicial, que exige pasar antes por una audiencia de conciliación en el MTSS (Ley 18.572). La multa de la IGTSS va al Estado y no reemplaza el cobro de lo que te deben: son cosas distintas.',
      },
      {
        heading: 'Hasta cuándo podés reclamar, y una aclaración',
        body: 'Los créditos laborales no duran para siempre. Según la Ley 18.091, la acción para reclamar prescribe al año contado desde el día siguiente al cese de la relación laboral, y hacia atrás solo se pueden reclamar los rubros generados en los últimos 5 años. La sola presentación ante el MTSS pidiendo audiencia de conciliación interrumpe ese plazo, así que si estás por quedarte sin tiempo, ese trámite lo frena. Esto es información general y no reemplaza el asesoramiento para tu caso: los recargos son pisos que tu convenio puede mejorar, y los detalles dependen de tu sector, tu categoría y tu documentación. El Ministerio de Trabajo es la referencia oficial, y si el monto es importante conviene un abogado laboralista; también existe asesoría gratuita en el Consultorio Jurídico de la Facultad de Derecho de la UdelaR y en los sindicatos del PIT-CNT.',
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
        a: 'En principio sí. El pago de las horas extra es un derecho irrenunciable, y los pactos de «sueldo global» que pretenden absorber el recargo son rechazados por la doctrina y la jurisprudencia: no eximen de pagar las horas realmente trabajadas con su recargo. Renunciar de antemano a un derecho cierto no es válido. Distinto es una transacción sobre créditos dudosos al terminar el vínculo, que la ley admite con requisitos.',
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
        a: 'Tomarlo como lo que es: un derecho, no una complicación. Verificá los registros de horario y, si efectivamente hizo horas por encima de su jornada, pagalas con el recargo que corresponda. Lo que no podés hacer es tomar represalias por el reclamo —descontarle, sancionarlo o endurecer su trato—: eso puede configurar un despido abusivo con indemnización agravada. La salida correcta y más económica es pagar lo que se debe.',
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
        body: 'Empecemos por desarmar un mito muy común. En el sector privado uruguayo no existe ninguna ley general que obligue al empleador a dar «minutos de tolerancia» para llegar tarde. La legislación laboral es dispersa y no está codificada, y ese margen de tolerancia solo existe cuando lo establece alguna de tres fuentes: el reglamento interno o la política de la empresa, tu contrato individual, o el convenio colectivo de tu rama (Consejo de Salarios). Por eso, si querés saber si «tenés» tolerancia y de cuánto, la respuesta no está en la ley sino en tu convenio y en el reglamento de tu lugar. Como referencia, en el sector público sí hay una tolerancia reglada (60 minutos mensuales, Decreto 319/010), pero eso rige para funcionarios públicos y no se traslada al privado: sirve nada más para ilustrar que la tolerancia es siempre reglamentaria o sectorial, nunca un piso legal universal.',
      },
      {
        heading: 'Dentro de la tolerancia no hay falta, aunque llegues siempre al límite',
        body: 'Este es el punto que más se malinterpreta, sobre todo desde el lado de quien supervisa. Cuando una empresa concede una tolerancia, está definiendo una zona donde llegar «tarde» se considera, a todos los efectos, llegar puntual. Dentro de ese margen no hay incumplimiento, y sin incumplimiento no hay nada que sancionar: ni una observación, ni un descuento, ni una «marca» en el legajo. Y esto incluye al que llega siempre pegado al límite: usar toda la tolerancia disponible no es una infracción ni una viveza, es usar un beneficio que la empresa otorgó. La falta recién aparece cuando se supera la tolerancia, no cuando se la aprovecha hasta el último minuto. Sancionar a alguien por llegar dentro del margen sería una sanción sin falta —contraria a la razonabilidad, a la igualdad de trato y a la buena fe (Código Civil, art. 1291)—, y encima expone a la empresa a un reclamo. Si a un supervisor le molesta que alguien «raspe» la tolerancia, el problema no es el empleado: es la política, y se cambia por la vía correcta, no castigando a una persona.',
      },
      {
        heading: 'El descuento por llegar tarde: proporcional, nunca una multa',
        body: 'Cuando la llegada tarde sí supera la tolerancia, hay que distinguir dos cosas que se confunden todo el tiempo. Una es el descuento proporcional: la empresa puede no pagar el tiempo efectivamente no trabajado, porque a trabajo no prestado no corresponde salario. Si llegaste 20 minutos tarde fuera de tolerancia, te pueden descontar esos 20 minutos. Eso es legítimo y no es un castigo. Otra cosa muy distinta —y prohibida— es la multa: descontar más tiempo del que faltaste, «de castigo». Descontar una hora, o un día, por una tardanza de 20 minutos es una multa pecuniaria que viola la intangibilidad del salario, protegida por el Convenio 95 de la OIT (ratificado por la Ley 12.030) y rechazada por la jurisprudencia; la propia Institución Nacional de Derechos Humanos calificó ese tipo de descuentos punitivos como una violación flagrante. En criollo: te pueden descontar lo que no trabajaste, jamás usar tu sueldo como herramienta de castigo.',
      },
      {
        heading: 'El poder disciplinario del empleador y sus límites',
        body: 'El empleador tiene poder disciplinario: es la contracara de la subordinación, y le permite sancionar faltas reales. Pero en Uruguay ese poder no está reglamentado por ley en el sector privado, y sus límites los construyeron la doctrina y la jurisprudencia. Para que una sanción sea válida tiene que cumplir varias condiciones: partir de una falta laboral real y vinculada al trabajo; ser proporcional a la gravedad; ser gradual (empezar por lo leve y escalar ante la reiteración); ser contemporánea (sancionar cerca del hecho, porque dejar pasar mucho tiempo se lee como perdón tácito); no castigar dos veces la misma falta (non bis in idem); no ser retroactiva; aplicarse con igualdad de trato, sin elegir a dedo; y respetar la dignidad del trabajador. Además, la carga de probar la falta recae en el empleador. Una sanción que se sale de estos carriles es ilegítima, se puede impugnar y, si es grave, puede habilitar al trabajador a considerarse despedido (despido indirecto) y cobrar la indemnización.',
      },
      {
        heading: 'La escala de sanciones: de la observación al despido',
        body: 'Las sanciones válidas van de menor a mayor, y esa gradualidad no es un detalle: es un requisito. Primero, la observación o llamado de atención verbal, para faltas leves. Después, el apercibimiento o amonestación escrita, que queda como constancia en el legajo. Más arriba, la suspensión disciplinaria sin goce de sueldo, que es la única sanción con contenido económico admitida —no viola la intangibilidad salarial porque durante la suspensión no hay trabajo prestado— y que la jurisprudencia acota (suele empezar en un día y escalar con la reiteración, con un tope del orden de 15 días). Y en el extremo, el despido. Atención con una distinción fina: la suspensión disciplinaria (por una falta ya probada) se admite; la suspensión preventiva sin sueldo (mientras se investiga, antes de probar nada) no, porque descontar el salario antes de acreditar la falta sería un castigo anticipado. Y nunca son sanciones válidas la multa, el descuento punitivo del salario ni empeorar las condiciones de trabajo como represalia.',
      },
      {
        heading: '¿Pueden cambiar la tolerancia o el horario? El ius variandi',
        body: 'Sí, dentro de ciertos límites. El empleador tiene el llamado ius variandi: la facultad de adecuar las condiciones no esenciales del trabajo a una necesidad real de la empresa. Tampoco está codificado en Uruguay, pero la doctrina y la jurisprudencia le marcan la cancha: el cambio tiene que responder a una necesidad concreta y no a un capricho, ser razonable, aplicarse hacia el futuro (nunca retroactivamente) con un preaviso razonable, y no causar un perjuicio material ni moral al trabajador. Llevado a la puntualidad: una empresa puede endurecer o eliminar una tolerancia que hasta ahora daba, pero debe comunicarlo antes, por escrito y para todo el personal por igual. Lo que no puede es sancionar hacia atrás tardanzas que en su momento estaban amparadas por la tolerancia vigente, ni usar el cambio de regla como castigo dirigido a una persona. Si la variación recae sobre algo esencial o causa un perjuicio, se vuelve abusiva y habilita el despido indirecto indemnizado.',
      },
      {
        heading: 'Cuándo la impuntualidad puede costar el trabajo, y una aclaración',
        body: 'Las llegadas tarde y las inasistencias reiteradas e injustificadas pueden, en el extremo, configurar notoria mala conducta y habilitar el despido sin indemnización (Ley 12.597, art. 10). Pero el estándar es exigente y rara vez se llega ahí de un día para el otro: la ley pone la carga de probar los hechos en el empleador, y la jurisprudencia exige que la conducta sea reiterada y persistente, que haya sido sancionada gradualmente antes (observaciones, apercibimientos escritos, suspensiones) y que el trabajador igual haya persistido, todo documentado y notificado. En la duda, se aplica el régimen indemnizatorio común, es decir, el despido se paga. Un párrafo final importante: los dos problemas típicos —el que reclama horas extra y el que llega justo dentro de la tolerancia— son independientes y no se mezclan. No se puede castigar al puntual por «rasparla», ni negarle o descontarle las horas extra al que las reclama; cruzar ambos, o tomar represalias por un reclamo, puede configurar despido abusivo con indemnización agravada (Código Civil, arts. 1319 y 1321; Suprema Corte, Sentencia 1402/2019). Esto es información general y no asesoramiento: mirá siempre tu convenio y tu reglamento, y ante un conflicto consultá en el MTSS o con asesoría jurídica (gratuita en el Consultorio de la UdelaR o en tu sindicato).',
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
        a: 'No. Te pueden descontar el tiempo que efectivamente no trabajaste (si llegaste 15 minutos tarde fuera de tolerancia, esos 15 minutos), porque a trabajo no prestado no corresponde salario. Pero descontar más «de castigo» —una hora o un día por una tardanza chica— es una multa pecuniaria prohibida: viola la intangibilidad del salario (Convenio OIT 95, ratificado por la Ley 12.030). El descuento debe ser proporcional, nunca punitivo.',
      },
      {
        q: '¿La empresa está obligada por ley a darme minutos de tolerancia?',
        a: 'No en el sector privado. Ninguna ley general obliga a conceder tolerancia; existe solo si la fija el reglamento interno, tu contrato o el convenio colectivo de tu rama. Por eso, para saber si tenés tolerancia y de cuánto, hay que mirar tu convenio y el reglamento de tu lugar, no la ley. (En el sector público sí hay una tolerancia reglada, pero no se aplica al ámbito privado.)',
      },
      {
        q: '¿Pueden suspenderme sin sueldo por llegar tarde?',
        a: 'Puede ser una sanción válida, pero con condiciones. La suspensión disciplinaria sin goce de sueldo se admite para faltas reales, siempre que sea proporcional, gradual (normalmente después de observaciones y apercibimientos previos) y contemporánea al hecho. No se admite la suspensión preventiva sin sueldo antes de probar la falta, ni suspender por algo que estaba dentro de la tolerancia. La jurisprudencia además acota la duración (suele topearse en el orden de los 15 días).',
      },
      {
        q: '¿Pueden echarme sin indemnización por llegadas tarde?',
        a: 'Solo en casos extremos. La impuntualidad reiterada e injustificada puede llegar a configurar notoria mala conducta, que priva de la indemnización (Ley 12.597, art. 10), pero el estándar es muy exigente: la conducta debe ser persistente, haber sido sancionada gradualmente antes y estar documentada, y la carga de probarlo la tiene el empleador. En la duda, el despido se paga igual con la indemnización común. Rara vez una o dos tardanzas justifican perder la indemnización.',
      },
      {
        q: 'Reclamé horas extra y ahora me aprietan con la puntualidad. ¿Es legal?',
        a: 'No, y es un terreno peligroso para la empresa. Los dos temas son independientes: reclamar horas extra impagas es ejercer un derecho, y responder con sanciones, descuentos o un endurecimiento selectivo de la disciplina puede configurar una represalia. Un despido motivado por el reclamo es un despido abusivo, con indemnización agravada por encima de la común (Código Civil, arts. 1319 y 1321; Suprema Corte, Sentencia 1402/2019). Si te pasa, documentá la secuencia (reclamo primero, «apriete» después) y asesorate.',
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
        body: 'En la actividad privada, los días que faltás certificado no te los paga la empresa: te los paga el BPS, con una prestación que se llama subsidio por enfermedad y que nació con el Decreto-Ley 14.407, del 22 de julio de 1975. Una aclaración que conviene tener antes de abrir la norma, porque desconcierta a cualquiera: ese decreto-ley creó un organismo al que llamó ASSE, «Administración de los Seguros Sociales por Enfermedad» (art. 1), y por eso todos sus artículos siguen diciendo «ASSE»; no es la ASSE de hoy, que es la Administración de los Servicios de Salud del Estado y la creó otra ley, la 18.161 de 2007. Para tener derecho hay un mínimo de cotización, y el BPS lo escribe distinto según cómo cobres, así que conviene no mezclarlos. Si sos jornalero o destajista: «75 jornales efectivos, trabajados en el año anterior a la fecha del último día trabajado». Si sos mensual: «3 meses de actividad efectiva en el año inmediato anterior a la enfermedad, en una o más empresas, ya sea consecutivos o interrumpidamente». Las dos diferencias importan: al jornalero el año se le cuenta hacia atrás desde su último día trabajado, no desde la enfermedad, y la coletilla de sumar varias empresas y períodos cortados el BPS la escribe para el mensual. El decreto-ley lo dice más corto, con su propia unidad de tiempo: «setenta y cinco jornales o tres meses en su caso como mínimo dentro de los doce meses inmediatos anteriores a la fecha de la denuncia de la enfermedad» (art. 9). Las embarazadas tienen derecho aunque no lleguen a ese mínimo de jornales. Si tenés más de un empleo, ojo con esto: el BPS exige que estés certificado en todos al mismo tiempo. Y un detalle que aparece cuando ya es tarde: si te enfermás estando de licencia anual, hay que suspender la licencia para poder ampararte al subsidio. El trámite, en cambio, no lo hacés vos. El BPS es explícito: «Es deber del trabajador beneficiario del subsidio informar a la empresa que se ha certificado por enfermedad. No deberá presentarse en BPS», porque el prestador de salud ingresa los datos por sistema y eso genera automáticamente la solicitud; las certificaciones se cargan dentro de las 48 horas siguientes a la consulta médica. Tu parte son dos avisos: el de tu empleador —que después tiene que informarle al BPS tu último día trabajado, un dato que el BPS le pide expresamente «para la liquidación del subsidio»— y, si el dinero no aparece, el de tu prestador de salud, para confirmar que la certificación se cargó.',
      },
      {
        heading: 'Cuánto cobrás: el 70 %, sobre qué base, y el tope que no conviene calcular',
        body: 'El subsidio es el 70 %, y las dos preguntas que siguen son el 70 % de qué y hasta cuánto. La base que aplica hoy el BPS es «el equivalente al 70 % de todos sus ingresos que constituyan materia gravada», sin contar el aguinaldo, calculado «en base al promedio del total de lo percibido en los 180 días anteriores al último día del mes anterior al de la enfermedad o accidente». O sea que no es tu último sueldo: es un promedio semestral, y por eso un mes flojo o un mes cargado de horas extra te corre el número. Si abrís el decreto-ley vas a encontrar otra cosa, y conviene saber por qué antes de sospechar del organismo: el texto de 1975 describe una base más angosta —el 70 % «de su sueldo o jornal básico o habitual», excluidas las partidas por locomoción, viáticos, habilitación, quebrantos de caja, horas extras y retribuciones especiales (art. 13, numeral 2)—, pero esa es la base original y hace más de una década que quedó sustituida. Lo hizo la Ley 18.725 en su artículo 2: «A partir del 1º de enero de 2011, serán remuneraciones computables para el cálculo del subsidio por enfermedad previsto por el Decreto-Ley Nº 14.407 […] todas las que constituyan materia gravada a los efectos de las contribuciones especiales de seguridad social». O sea que no hay divergencia entre la norma y la práctica: el BPS liquida sobre materia gravada porque es lo que manda la ley vigente. El numeral 2 del art. 13 sirve para entender de dónde viene el 70 %, no para calcular tu base. El aguinaldo no se pierde: se cobra aparte como cuota parte, porque el propio decreto-ley se lo reconoce al beneficiario (art. 28) y su reglamento manda pagar «la doceava parte» junto con el subsidio (Decreto 7/976, art. 12). El tope vigente que publica el BPS es de $ 67.754 con vigencia 01/2026. Para los patrones con derecho, el BPS liquida sobre el ficto patronal o la categoría por la que aportan, con el mismo tope de $ 67.754, y para los rurales lo publica así, en sus palabras: «El tope mensual de los patrones rurales a partir del 01/2026 asciende al 70 % del ficto patronal ($ 40.655)». Ese tope no lo calcules, y este es el motivo: son tres normas encadenadas y la primera ya no manda. El artículo 27 del decreto-ley escribe el máximo como «el triple del monto del salario mínimo nacional en su valor nominal», y esa unidad murió en 2011: la Ley 18.725, artículo 1, «fija el monto máximo del subsidio por enfermedad a que refiere el artículo 27 del Decreto-Ley Nº 14.407» en Bases de Prestaciones y Contribuciones, con una escala que arranca en 4 BPC el 1º de enero de 2011 y sube una por año hasta las 8 BPC del 1º de enero de 2015. Recién después entra la Ley 19.003, que no cambia la unidad sino que la indexa: nombra expresamente «los montos máximos del subsidio por enfermedad previsto por el Decreto-Ley Nº 14.407, de 22 de julio de 1975, con las modificaciones de la Ley Nº 18.725» entre las prestaciones que ajusta (art. 2, literal A), y su artículo 1 —en la redacción vigente, la que le dio el artículo 739 de la Ley 19.924— los mueve desde el 1º de enero de 2021 por la variación de la Base de Prestaciones y Contribuciones, convirtiendo a BPC los topes vigentes al 31 de diciembre de 2020. Multiplicar el salario mínimo por tres te va a dar otro número; el que se paga es el que el BPS publica cada enero. Caso aparte: si es accidente de trabajo, la indemnización la sirve el Banco de Seguros del Estado, que cubre 2/3 del jornal habitual (66,67 %), y el BPS abona el 3,33 % restante para completar el 70 %.',
      },
      {
        heading: 'Desde qué día se paga: el cuarto, salvo internación',
        body: 'Esta es la pregunta que más plata mueve y la que peor circula. El artículo 14 dice que el beneficiario percibe el subsidio «a partir del cuarto día de ausencia provocada por enfermedad o accidente», y el BPS lo repite en sus mismos términos: «El subsidio se abonará a partir del cuarto día de certificación». Es decir que los tres primeros días no los cubre el subsidio. Y acá hay que ser honesto con lo que la norma no dice: ni el decreto-ley ni su reglamentación, el Decreto 7/976, ponen esos tres días a cargo del empleador. Simplemente quedan fuera de la prestación. Si en tu empresa te los pagan igual, eso sale del convenio colectivo de tu rama o de una política interna, no de esta ley, así que preguntá de dónde salen antes de darlo por hecho. La excepción sí existe, y es una sola: la internación. El artículo 14 la escribe así: «En los casos que el beneficiario haya sido hospitalizado no habrá período de pérdida del subsidio, a partir de la internación», y el BPS la aplica también a la internación domiciliaria: «En caso de internación, en la mutualista o en el domicilio, se abonará a partir del primer día». Una aclaración más, porque la vas a escuchar mal contada: ninguna de las tres fuentes —el artículo 14, el Decreto 7/976 y la página del BPS— nombra la intervención quirúrgica como una causal aparte. Lo que abre el pago desde el primer día es la internación. Una cirugía que te deja internado entra por esa puerta; una cirugía ambulatoria, sin internación, no aparece amparada por esa excepción en ninguna de las tres, así que no cuentes con ella sin preguntar antes en el BPS.',
      },
      {
        heading: 'Cuánto puede durar: un año, la prórroga, y el día en que se termina',
        body: 'El plazo máximo es de un año, «que podrá ser extendido hasta en un año más por votación unánime y fundada de los integrantes del Directorio» (art. 14). El BPS lo publica igual y le agrega la otra forma de contarlo, aunque la escribe de dos maneras en la misma página y una de las dos se malinterpreta sola. En el bloque «Derecho a percibir» dice: «hasta un año, con un año más de prórroga si la certificación es consecutiva o hasta 4 años interrumpidos por la misma dolencia», y leída suelta esa frase deja creer que se pueden cobrar cuatro años. No es así, y la aclaración está en la misma página, en su párrafo de apertura: «El BPS puede cubrir al trabajador hasta un año por motivo de enfermedad, con otro año de prórroga como máximo, o 2 años alternados dentro de los últimos 4 años, por la misma dolencia». El máximo a cobrar son dos años; los cuatro son la ventana dentro de la cual se acumulan los tramos. Eso se apoya en el artículo 15: los períodos separados dentro de un lapso de cuatro años, cuando responden a «una unidad de dolencia», se acumulan «a los efectos de computar los plazos máximos». En criollo, la misma enfermedad cortada en tramos no reinicia el reloj, pero tampoco estira el techo. Y hay que decir qué pasa cuando el reloj se agota, porque es lo más duro de esta guía: el artículo 16 establece que si al término de esos plazos la enfermedad no te permite volver a ejercer tus actividades laborales, cesan tus derechos a los beneficios del organismo, «pudiendo ser dado de baja por la empresa, sin indemnización», sin perjuicio de la cobertura que te corresponda por invalidez o desocupación forzosa. Antes de llegar ahí hay dos controles. Uno: quien lleva más de tres meses de licencia médica debe ser sometido cada noventa días a un Tribunal Médico del Servicio de Certificaciones Médicas (art. 14). Dos: si una junta médica te declara física o intelectualmente imposibilitado para el desempeño de tu empleo, el subsidio se sigue pagando por hasta ciento ochenta días con carácter prejubilatorio mientras se define tu jubilación por incapacidad (art. 17, y el BPS lo publica en los mismos términos). Ese adelanto no es regalado: después se descuenta de la primera liquidación jubilatoria.',
      },
      {
        heading: '¿Me pueden despedir estando certificado? El artículo 23',
        body: 'La respuesta corta es no, y la larga es la que sirve. El artículo 23 del Decreto-Ley 14.407 dice: «Las empresas no podrán despedir ni suspender al trabajador que esté ausente por razones de enfermedad si ha cumplido los requisitos que establece esta ley y su reglamentación, quedando obligadas a reincorporarlo a sus tareas habituales toda vez que haya sido dado de alta por ASSE» —ese «ASSE» es el organismo de 1975, el del seguro, no tu prestador de hoy—. Y la protección no se corta el día del alta: «El trabajador dado de alta no podrá ser despedido antes de que transcurran treinta días de su reincorporación a la empresa». Esos treinta días tienen un disparador concreto, y está en el reglamento: el trabajador dado de alta debe presentarse a la empresa dentro de las veinticuatro horas hábiles siguientes al otorgamiento del alta, «momento en que comenzará a regir el término de treinta días» (Decreto 7/976, art. 10). Ahora, el punto que conviene entender bien, porque es donde se generan las falsas expectativas: la norma prohíbe, pero lo que hace en concreto es ponerle precio. «La violación de esta obligación traerá aparejado que el pago de la indemnización por despido sea el doble de la normal», con dos defensas para el empleador: que demuestre la notoria mala conducta del trabajador, o que el despido «no esté directa o indirectamente vinculado con la enfermedad o accidente de trabajo». No dice que el despido sea nulo ni que te tengan que reinstalar: dice que se paga el doble. Por eso, si te despiden certificado o dentro de esos treinta días, lo que hay que documentar es la secuencia con fechas —el certificado, el alta, el día que te presentaste, el día del despido—, porque es la prueba de que corresponde el doble y no la indemnización común. Un último detalle del mismo artículo, que explica algo que suele sorprender: al suplente que entró en tu lugar la empresa no le debe indemnización si lo despide justamente por tu reingreso, siempre que le haya notificado esas condiciones de admisión y haya comunicado la admisión temporaria «a la Inspección General del Trabajo y la Seguridad Social y al Servicio Nacional de Empleo (SENADEMP)».',
      },
      {
        heading: 'Lo que la certificación no te congela (y con qué no se acumula)',
        body: 'Tres reglas que evitan casi todas las discusiones de liquidación. La primera: el tiempo certificado cuenta. El artículo 21 dice que ese tiempo «será computado como si realmente hubiera trabajado para la aplicación de las normas del derecho del trabajo de que sea titular», así que tu antigüedad sigue corriendo mientras estás de licencia médica. La segunda es la excepción que el mismo artículo se reserva: la licencia y las sumas para su mejor goce —o sea el salario vacacional— quedan afuera de esa ficción y «se obtendrán y percibirán, respectivamente, en forma proporcional al período trabajado». Traducido: certificarte no te hace perder antigüedad, pero sí te genera menos días de licencia y menos salario vacacional, en proporción. La tercera: el subsidio no se suma con otras cosas. Desde la redacción que le dio la Ley 17.786, el artículo 25 establece que el subsidio por enfermedad común «no es acumulable a la percepción del subsidio por desempleo, ni a retribuciones de actividad, ni al adelanto prejubilatorio, ni a las indemnizaciones temporarias por accidente de trabajo». Por eso no existe estar en seguro de paro y certificado cobrando los dos. Dos datos más para tener a mano: durante el subsidio seguís aportando, y el aporte del trabajador se descuenta del propio subsidio en el momento del pago (arts. 10 y 22); y el subsidio es inembargable, con las mismas excepciones que rigen para los sueldos (art. 24). Si renunciaste estando amparado, el BPS avisa que para las renuncias a partir del 27/08/2019 el subsidio se percibe «hasta la fecha de baja inclusive».',
      },
      {
        heading: 'Si trabajás para el Estado, este no es tu régimen (y cambió en 2026)',
        body: 'Todo lo anterior es el régimen del trabajador privado. Los funcionarios presupuestados o contratados de la Administración Central y de los organismos de los artículos 220 y 221 de la Constitución —con excepción de los Entes Autónomos— tienen su propio subsidio, en los artículos 13 a 29 de la Ley 20.075, y le acaban de cambiar los números. Antes de los números va la diferencia de fondo, que da vuelta la primera sección de esta guía: acá no paga el BPS. El artículo 20 se titula «Responsable de la cobertura del subsidio por enfermedad» y dice que «El monto a abonar al funcionario por concepto de subsidio por enfermedad regulado en la presente ley, estará a cargo del organismo al que pertenece el funcionario», financiado dentro del mismo organismo con cargo a las economías del grupo 0 «Servicios Personales». Quien supervisa el régimen es la Oficina Nacional del Servicio Civil (art. 21), y los controles sobre tus certificaciones —inspección domiciliaria, auditoría médica— los puede disponer tanto el BPS como tu propio organismo empleador (art. 22). Con la redacción que les dio la Ley 20.446, que rige desde el 1º de enero de 2026 por su artículo 3, el funcionario dispone de doce días de licencia al año, no acumulables, para cubrir inasistencias por enfermedad o accidente debidamente justificadas; recién «a partir del decimotercer día de inasistencia en el año, de forma alternada o consecutiva», empieza a cobrar el subsidio, que es del 75 % de su salario por todo concepto, excluidos los beneficios sociales, la antigüedad, las partidas por locomoción, viáticos y horas extras. Los requisitos se parecen a los del privado: setenta y cinco jornales o tres meses registrados como mínimo, computados desde el ingreso, en el mismo u otro organismo público, y quien no los alcance cobra en forma proporcional al tiempo trabajado (art. 15). Las excepciones, en cambio, son mucho más amplias: el artículo 18 manda pagar «desde el primer día el subsidio correspondiente al 100 %» de la remuneración en accidentes laborales, enfermedades profesionales, enfermedades enmarcadas en alertas sanitarias del Ministerio de Salud Pública, enfermedades padecidas durante el embarazo o que pongan en riesgo a la madre o al feto, enfermedades de salud mental y enfermedades invalidantes que conlleven tratamientos prolongados. La internación también paga el 100 % desde el primer día y mientras dure, con un agregado que el régimen privado no tiene: si fue internación hospitalaria, puede prolongarse hasta siete días de convalecencia en domicilio por indicación del médico tratante. Los Gobiernos Departamentales y los Entes Autónomos pueden adoptar este régimen comunicándoselo a la ONSC y al BPS (art. 14). Y ojo con el borde: hay vínculos del sector público que el BPS sí ampara con el subsidio del privado y los enumera uno por uno en su página, así que verificá el tuyo antes de asumir en qué régimen estás.',
      },
      {
        heading: 'Dónde verificar y una aclaración',
        body: 'Los importes de esta guía tienen fecha: el tope de $ 67.754 y el de $ 40.655 para los patrones rurales son los que el BPS publica con vigencia 01/2026, y el BPS los actualiza. Los porcentajes, los plazos y el artículo 23 salen del texto vigente del Decreto-Ley 14.407 y de su reglamentación; los del sector público, de la Ley 20.075 con la redacción de la Ley 20.446. Esto es información general y no asesoramiento para tu caso. Si el subsidio no aparece, empezá por confirmar dos cosas que no dependen de vos: que el prestador cargó la certificación y que la empresa informó tu último día trabajado. Si te lo liquidaron por debajo, pedí el detalle por escrito antes de discutir. Y si te despidieron estando certificado o dentro de los treinta días del reintegro, armá la línea de tiempo con fechas y consultá: la audiencia de conciliación en el Ministerio de Trabajo es paso previo a cualquier juicio laboral y además interrumpe la prescripción, y eso último está escrito: la Ley 18.091, en su artículo 3, dice que «La sola presentación del trabajador o su representante ante el Ministerio de Trabajo y Seguridad Social, solicitando audiencia de conciliación prevista en el artículo 10 del decreto-ley Nº 14.188 […] interrumpe la prescripción». Para el reclamo por el doble tenés abogados laboralistas, el Consultorio Jurídico gratuito de la Facultad de Derecho de la UdelaR y tu sindicato.',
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
        a: 'El BPS paga el 70 % de todos tus ingresos que constituyan materia gravada, sin contar el aguinaldo (que se cobra aparte como cuota parte), calculado sobre el promedio de los 180 días anteriores al último día del mes anterior a la enfermedad, con un tope de $ 67.754 con vigencia 01/2026. Se abona a partir del cuarto día de certificación, salvo internación, en cuyo caso se paga desde el primer día. El tope lo actualiza el BPS, así que verificá el vigente antes de hacer cuentas.',
      },
      {
        q: '¿Quién me paga los tres primeros días de la certificación?',
        a: 'El subsidio no los cubre: se abona desde el cuarto día. Y hay que decirlo derecho: ni el Decreto-Ley 14.407 ni su reglamentación, el Decreto 7/976, ponen esos tres días a cargo del empleador. Si tu empresa te los paga, eso viene del convenio colectivo de tu rama o de una política interna, no de esta ley. Antes de contar con esa plata, preguntá cuál de las dos cosas es.',
      },
      {
        q: 'Me operan. ¿Cobro desde el primer día?',
        a: 'Depende de si hay internación, no de si hay cirugía. La excepción que adelanta el pago al primer día está escrita sobre la hospitalización: el artículo 14 dice que si el beneficiario fue hospitalizado no hay período de pérdida del subsidio a partir de la internación, y el BPS la extiende a la internación domiciliaria. La intervención quirúrgica no figura como causal aparte en el artículo 14, ni en el Decreto 7/976, ni en la página del BPS. Si tu cirugía es ambulatoria y no hay internación, no des por hecho el primer día: consultalo en el BPS.',
      },
      {
        q: '¿Me pueden despedir estando certificado?',
        a: 'No pueden, y si igual lo hacen la ley le pone precio. El artículo 23 del Decreto-Ley 14.407 prohíbe despedir o suspender al trabajador ausente por enfermedad que cumplió los requisitos, obliga a reincorporarlo cuando se le da el alta y extiende la protección treinta días más desde el reintegro. Violar esa obligación hace que la indemnización por despido sea el doble de la normal, salvo que el empleador pruebe notoria mala conducta o que el despido no está directa ni indirectamente vinculado con la enfermedad. Lo que la norma no dice es que el despido sea nulo: no manda reinstalarte, manda pagar el doble.',
      },
      {
        q: 'Estar certificado, ¿me hace perder antigüedad, licencia o salario vacacional?',
        a: 'Antigüedad no: el artículo 21 computa el tiempo de enfermedad «como si realmente hubiera trabajado» para las normas laborales de las que seas titular. Licencia y salario vacacional sí, y está en el mismo artículo: son la excepción expresa y se obtienen y se cobran en forma proporcional al período efectivamente trabajado. O sea que una certificación larga no te toca la antigüedad, pero te recorta los días de licencia y el complemento que va con ellos.',
      },
      {
        q: '¿Puedo estar en seguro de paro y certificado a la vez?',
        a: 'No. El artículo 25, en la redacción que le dio la Ley 17.786, dice que el subsidio por enfermedad común no es acumulable con el subsidio por desempleo, ni con retribuciones de actividad, ni con el adelanto prejubilatorio, ni con las indemnizaciones temporarias por accidente de trabajo. Se cobra uno u otro, no los dos. Si estás en seguro de paro y te enfermás, consultá en el BPS cuál corresponde en tu situación antes de asumir cualquiera de los dos.',
      },
      {
        q: 'Soy funcionario público. ¿Me rige lo mismo?',
        a: 'Probablemente no. Los funcionarios presupuestados o contratados de la Administración Central y de los organismos de los artículos 220 y 221 de la Constitución, salvo los Entes Autónomos, se rigen por los artículos 13 a 29 de la Ley 20.075, con la redacción de la Ley 20.446 vigente desde el 1º de enero de 2026: doce días de licencia por enfermedad al año no acumulables, subsidio del 75 % recién a partir del decimotercer día de inasistencia en el año, y 100 % desde el primer día en las excepciones del artículo 18 (accidente laboral, enfermedad profesional, alertas sanitarias del MSP, embarazo, salud mental, enfermedades invalidantes) y en caso de internación. Y una diferencia que no es de detalle: ese subsidio no lo paga el BPS, lo paga tu propio organismo, porque el artículo 20 lo pone «a cargo del organismo al que pertenece el funcionario». Igual verificá tu vínculo: el BPS ampara con el régimen privado a varios vínculos del sector público y los enumera en su página.',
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
        body: 'El plazo no lo fija la costumbre de la empresa: está escrito. El artículo 31 de la Ley 10.449 dice que si el pago es mensual debe hacerse "dentro de los cinco primeros días hábiles y nunca después de los diez primeros días corridos del mes siguiente" al que corresponde; si es quincenal, dentro de los cinco días hábiles siguientes al vencimiento de la quincena; y si es semanal, al finalizar la semana. O sea que hay dos topes en el caso mensual y alcanza con pasar el segundo: el día 11 corrido ya no es una demora, es un incumplimiento. Esto importa porque casi todo lo que viene después —el recargo, la constancia, la conciliación— arranca cuando el crédito se volvió exigible, y esa fecha ahora la podés señalar con precisión.',
      },
      {
        heading: 'El 10 % que empieza a correr solo',
        body: 'El artículo 29 de la Ley 18.572 es de una sola línea y casi nadie lo nombra: "La omisión de pago de los créditos laborales generará automáticamente, desde su exigibilidad, un recargo del 10 % (diez por ciento) sobre el monto del crédito adeudado". Automáticamente y desde la exigibilidad: no hay que pedirlo, no hay que intimar, no depende de que un juez lo conceda. Se aplica sobre créditos laborales en general —sueldo, aguinaldo, licencia, salario vacacional, indemnización—, así que en una liquidación final impaga la diferencia no es simbólica. Cuando negocies, el número que tenés que poner sobre la mesa no es lo que figura en el recibo: es eso más el recargo.',
      },
      {
        heading:
          'Si todavía trabajás ahí: la Inspección, y la constancia que vale como título ejecutivo',
        body: 'La Inspección General del Trabajo y de la Seguridad Social (IGTSS) recibe denuncias por incumplimientos de la normativa laboral —recibos, licencias, salario vacacional, aguinaldos— y también por condiciones ambientales. Dos detalles que cambian la estrategia: el servicio de denuncias del MTSS está pensado para personas trabajadoras en actividad, es decir con el vínculo vigente, y en condiciones generales y ambientales la denuncia es anónima. Si ya te fuiste de la empresa, ese no es tu canal y te van a derivar al centro de asesoramiento. Y acá está la parte que casi nadie usa: el mismo artículo 31 de la Ley 10.449 establece que, vencidos los plazos y comprobada la mora, la Inspección "expedirá la constancia respectiva, que tendrá valor de título ejecutivo en beneficio del trabajador". Un título ejecutivo no es una carta: es el papel con el que se entra directamente a la vía ejecutiva, sin discutir primero si la deuda existe.',
        links: [
          { label: 'A quién le reclamo según el problema', to: '/a-quien-le-reclamo-uruguay' },
        ],
      },
      {
        heading: 'Si ya no trabajás ahí: la conciliación previa es la puerta obligatoria',
        body: 'Antes de iniciar un juicio laboral hay que tentar la conciliación previa: lo manda el artículo 3 de la Ley 18.572, ante el Centro de Negociación de Conflictos Individuales de Trabajo en Montevideo o ante la Oficina de Trabajo del interior. No es un trámite opcional que se pueda saltear para "ir directo al juzgado". La audiencia es gratuita y presencial, se pide con cédula y con la solicitud firmada, y la asistencia de abogado es obligatoria cuando el reclamo supera las 20 UR; por debajo de ese monto es optativa y se acompaña una planilla de cálculo firmada por un profesional del propio Ministerio. La solicitud tiene que decir los hechos y el detalle y monto de cada rubro reclamado, así que conviene llegar con la cuenta hecha y no con una idea aproximada.',
      },
      {
        heading: 'El reloj: un año para la acción, cinco para los créditos',
        body: 'Son dos plazos distintos y confundirlos es el error más caro. El artículo 1 de la Ley 18.091 dice que las acciones laborales prescriben al año, contado desde el día siguiente al cese de la relación de trabajo: ese es el tiempo que tenés para mover el reclamo una vez que te fuiste. El artículo 2 dice que los créditos laborales prescriben a los cinco años contados desde que pudieron ser exigibles: ese es el alcance hacia atrás de lo que podés reclamar. Y el artículo 3 agrega la pieza práctica: "La sola presentación del trabajador o su representante ante el Ministerio de Trabajo y Seguridad Social, solicitando audiencia de conciliación […] interrumpe la prescripción". Pedir la audiencia, entonces, no es solo el paso previo al juicio: es lo que frena el reloj mientras negociás.',
      },
      {
        heading: 'Qué llevar, y por qué el recibo no es el único papel',
        body: 'Llevá lo que fije fechas y montos: recibos de sueldo firmados, transferencias o comprobantes de pago parciales, el contrato si existe, mensajes donde la empresa reconozca la deuda o prometa una fecha, y tu propia planilla mes por mes con lo cobrado y lo adeudado. Si sospechás que además no te declararon, mirá tu historia laboral en el BPS antes de la audiencia: los períodos que faltan son un dato duro y se denuncian por un carril distinto. Nada de esto exige tener todo: el trabajador que perdió los recibos igual reclama, pero cada papel que aportás es un tramo menos que discutir.',
        links: [
          { label: 'Trabajo en negro: cómo comprobarlo', to: '/guias/trabajo-en-negro-uruguay' },
        ],
      },
      {
        heading: 'Lo que este camino no hace',
        body: 'No hay ninguna oficina que llame a tu empleador y te haga cobrar el mismo día. La denuncia en la Inspección persigue la infracción y puede terminar en sanción a la empresa, pero la sanción no es plata para vos; la conciliación abre la negociación y frena la prescripción, pero si la empresa no comparece o no acuerda, lo que sigue es un juicio. Tampoco te vamos a dar acá el monto de las multas ni una estimación de cuánto demora: la primera cambia por norma y la segunda depende de la oficina y del caso. Lo que sí es fijo, y es lo que conviene saber antes de sentarse, es el plazo legal de pago, el recargo automático, el valor de la constancia y el reloj de la prescripción.',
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
        body: 'La búsqueda típica —"abogado gratis Montevideo"— devuelve estudios privados con primera consulta bonificada, que no es lo mismo. Lo que sí hay es un conjunto de servicios públicos y universitarios, cada uno con su materia, su requisito de ingresos y su límite territorial. Elegir mal cuesta semanas: te atienden, escuchan y te derivan. La regla corta es esta: si el problema es laboral y todavía no hay juicio, el MTSS te asesora gratis; si es de consumo, es Defensa del Consumidor; si necesitás que alguien te represente en un juicio y no podés pagarlo, es la Defensoría Pública; y si necesitás una consulta jurídica general y vivís en Montevideo, es el Consultorio Jurídico de la Facultad de Derecho.',
        links: [
          { label: 'A quién le reclamo según el problema', to: '/a-quien-le-reclamo-uruguay' },
        ],
      },
      {
        heading: 'Defensoría Pública: cuando hace falta representación en un juicio',
        body: 'La Defensoría Pública depende del Poder Judicial y actúa en juicio por quien cumple los requisitos socioeconómicos, con defensorías especializadas por materia —civil, familia, laboral, penal— y por departamento. Dos cosas conviene tener claras antes de ir. La primera es que los juzgados no responden consultas jurídicas por internet: hay que ubicar en el directorio oficial la defensoría de tu materia y de tu departamento, y consultar allí requisitos y horarios de atención. La segunda es que no publicamos acá un umbral de ingresos: la admisión la resuelve la oficina mirando tu situación concreta, y una cifra copiada de un blog te haría desistir de un servicio al que quizás sí entrás.',
      },
      {
        heading:
          'Consultorio Jurídico de la Facultad de Derecho: la puerta más ancha, pero solo en Montevideo',
        body: 'El Consultorio Jurídico de la Facultad de Derecho de la Udelar atiende gratis a toda persona que viva en Montevideo, con agenda previa y de forma presencial, en el edificio Anexo de Colonia 1801 esquina Tristán Narvaja, y también en consultorios barriales repartidos por la ciudad. Tiene un tope de ingresos: para 2026 el máximo es de $ 55.000 nominales mensuales, según la resolución que lo rige, y se acredita con cédula y comprobantes. Hay materias que expresamente no toma: penal y violencia doméstica quedan afuera, y los amparos por medicación o cirugía de alto costo van por una vía propia. Fuera de Montevideo existen servicios equivalentes en las sedes del interior de la Udelar, con su propia cobertura.',
      },
      {
        heading: 'MTSS: la consulta laboral y salarial es gratuita y no hace falta abogado',
        body: 'Para trabajadores y empleadores de la actividad privada, el Ministerio de Trabajo ofrece una consulta laboral y salarial gratuita sobre una situación concreta, que puede hacerse en línea o presencial, y que en los casos previstos incluye la liquidación adjuntando los recibos de sueldo. Es el mejor primer paso cuando la pregunta es "¿cuánto me corresponde?" y todavía no hay conflicto abierto. Su límite es igual de importante: el resultado no es vinculante. Si hay juicio, plazo procesal o hace falta que alguien te represente, esa consulta no reemplaza a un abogado ni a la Defensoría del Trabajo.',
        links: [
          { label: 'Me deben el sueldo: cómo reclamar', to: '/guias/me-deben-el-sueldo-uruguay' },
        ],
      },
      {
        heading: 'Consumo y servicios regulados: el reclamo no necesita abogado',
        body: 'Si el problema es con un producto o un servicio, el reclamo ante Defensa del Consumidor no exige patrocinio letrado y es gratuito; el organismo convoca a una audiencia para tentar el acuerdo. Y si el servicio es de los regulados, hay ventanilla propia: banco, financiera o aseguradora van al Banco Central; luz y agua a URSEA; telefonía, internet y correo a URSEC. Presentar el caso en el lugar equivocado no lo redirige solo, así que verificar el organismo antes ahorra el trámite entero.',
        links: [
          {
            label: 'Defensa del Consumidor: qué puede y qué no',
            to: '/defensa-al-consumidor-uruguay',
          },
        ],
      },
      {
        heading: 'Cuándo la ley te exige abogado igual',
        body: 'Hay un caso concreto donde la asistencia letrada no es opcional: la conciliación previa laboral. El artículo 3 de la Ley 18.572 pide la solicitud escrita con asistencia de abogado, salvo que el reclamo sea inferior a 20 UR, y en ese tramo menor se presenta una planilla de cálculo firmada por un profesional del propio Ministerio. Por eso la secuencia razonable cuando el reclamo es grande y no tenés con qué pagar es al revés de lo que suele hacerse: primero conseguís la defensa —Defensoría Pública o Consultorio Jurídico— y recién después pedís la audiencia, no al revés.',
      },
      {
        heading: 'Qué no hace ninguna de estas puertas',
        body: 'Ninguna te consigue plata en el acto ni ordena a nadie devolvértela: asesoran, patrocinan o median. Ninguna atiende consultas jurídicas por correo electrónico como si fueran un chat; casi todas piden agenda previa y presencialidad. Y ninguna cubre todas las materias: penal y violencia doméstica tienen circuitos propios, con la Defensoría Pública como referencia. Antes de ir, llevá el problema escrito en tres líneas, las fechas y los papeles: la mitad del valor de una consulta gratuita se pierde reconstruyendo la historia en el mostrador.',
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
        body: 'Hay dos figuras distintas detrás del mismo llamado. La Unidad Defensa del Consumidor lo explica así: el acreedor original puede encargarle la cobranza a otra empresa —que gestiona en su nombre— o puede vender la deuda a otro acreedor, la llamada cartera cedida. La diferencia no es teórica: define a quién le pagás, quién puede firmarte un finiquito válido y ante quién reclamás si algo sale mal. Preguntá siempre lo mismo antes de cualquier otra cosa: si están gestionando o si compraron el crédito, y quién es hoy el acreedor. Un gestor que no puede responder eso por escrito tampoco puede cerrarte la deuda.',
      },
      {
        heading: 'Pedí el detalle por escrito antes de acordar nada',
        body: 'Antes de aceptar un monto, pedí por escrito el origen de la deuda, el capital, los intereses, los cargos, las fechas, la imputación de los pagos que ya hiciste y el importe exacto de cancelación. Si el crédito nació en una institución supervisada por el Banco Central, el reclamo formal va primero allí: el BCU reconoce el derecho a comprobantes, estados de cuenta y carta de pago al cancelar. Guardá cada recibo. Y no pagues contra una cifra dicha por teléfono: sin detalle no hay forma de saber si el número incluye conceptos que ya pagaste o intereses calculados sobre intereses.',
        links: [{ label: 'Saldar deudas: cómo negociar', to: '/saldar-deudas-uruguay' }],
      },
      {
        heading: 'Por qué no pueden retenerte el sueldo',
        body: 'Es la amenaza más repetida y la que menos se sostiene. Las retenciones sobre sueldos y pasividades están tasadas por la Ley 17.829: su artículo 1 enumera cuáles se admiten —pensiones alimenticias dispuestas judicialmente, garantías de alquiler, cuotas sindicales, créditos sociales, hipotecarios, seguros de vida, afiliaciones a servicios de salud, créditos de nómina y operaciones cooperativas, entre otras— y su artículo 3 fija un piso: no se puede retener al punto de que la persona perciba menos del 35 % de su retribución nominal una vez deducidos impuestos y aportes, porcentaje que baja a 30 % en los casos de garantía de alquiler y operaciones cooperativas. Además, solo pueden ordenar retenciones las entidades habilitadas expresamente por ley y, fuera de las judiciales, media el consentimiento escrito del trabajador. Una empresa de cobranza que te llama no está en esa lista: para llegar a tu sueldo hay que pasar por un juicio.',
      },
      {
        heading: 'El Clearing: diez años de tope y saldos que no se actualizan solos',
        body: 'El Clearing de Informes es una base de datos privada regulada por la Ley 18.331, no un registro del Banco Central. Dos datos que la Unidad Defensa del Consumidor publica y que conviene tener presentes al negociar: diez años es el plazo máximo que un registro permanece allí, y esa base no actualiza la información, por lo que los saldos figuran por el importe con el que fueron ingresados. Traducido: pagar no borra el dato por arte de magia, y el importe que se ve puede no ser el que debés hoy. Si vas a cancelar, exigí la constancia y verificá después cómo quedó informado.',
        links: [{ label: 'Cómo salir del Clearing', to: '/salir-del-clearing' }],
      },
      {
        heading: 'Los intereses que crecen sobre sí mismos',
        body: 'La misma fuente oficial aclara algo que explica por qué una deuda chica se vuelve impagable: los intereses moratorios son capitalizables, es decir que el interés genera interés. También aclara que no es obligación del acreedor avisarte del atraso, salvo que la operación tenga garante o fiador, en cuyo caso a estos hay que avisarles antes de aplicar la mora. Por eso el primer pedido siempre es el detalle: sin ver cómo se compone el saldo no hay manera de discutirlo, ni de detectar si la tasa se fue por encima de los topes de usura.',
      },
      {
        heading: 'La norma antiacoso que buscamos y no encontramos',
        body: 'Acá hay que ser honestos, porque en internet abundan listas de "lo que un cobrador tiene prohibido" que en realidad son argentinas. Buscamos en la normativa uruguaya una norma específica que regule la frecuencia de los llamados de cobranza, prohíba contactar a familiares o al empleador o tipifique el hostigamiento del cobrador, y no la encontramos. Publicamos la ausencia en vez de inventarla. Lo que sí existe es el marco general: si hay relación de consumo, el trato y la información quedan bajo la Ley 17.250 y su organismo de aplicación; si el crédito es de una institución supervisada, el Banco Central recibe la denuncia; y si hay amenazas o difusión de datos personales, eso ya se juzga por normas propias, penales o de protección de datos. Que no haya una regla de "no más de X llamadas" no significa que cualquier cosa esté permitida.',
        links: [
          { label: 'A quién le reclamo según el problema', to: '/a-quien-le-reclamo-uruguay' },
        ],
      },
      {
        heading: 'Qué hacer, en orden',
        body: 'Identificá al acreedor actual y pedí todo por escrito, incluida la propuesta de acuerdo. No pagues sin el detalle ni firmes reconocimientos de deuda sin leerlos: reconocer una deuda prescripta puede reabrir lo que el tiempo ya había cerrado. Si vas a arreglar, acordá el finiquito y la constancia antes de transferir. Y si el trato se pasa de la raya, dejá rastro: guardá mensajes, anotá fechas y horas, y llevá eso a la ventanilla que corresponda según quién sea el acreedor. Una carpeta ordenada vale más que una discusión telefónica.',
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
    title: 'Feriados pagos: cuándo se cobra doble',
    description:
      'Cinco feriados pagos generales; Carnaval y Semana de Turismo son comunes, salvo convenio. Cómo se paga y qué cambia al redistribuir las horas del sábado.',
    tag: 'FERIADOS',
    updatedAt: '2026-11-04',
    sections: [
      {
        heading: 'Primero, distinguí el régimen general de tu convenio',
        body: 'Para calcular el pago de un feriado en la actividad privada, importa su clasificación y el convenio que te corresponde. En el régimen general, los feriados pagos se cobran aunque no se trabajen y trabajar ese día se remunera doble. En los comunes no hay un adicional por el solo hecho de ser feriado. Un convenio colectivo puede reconocer otros feriados pagos para una rama de actividad: revisalo antes de concluir que sólo te corresponden las cinco fechas generales. Que el comercio cierre no alcanza para decidir cómo se liquida ese día.',
      },
      {
        heading: 'Los cinco feriados pagos del régimen general',
        body: 'El artículo 18 de la Ley 12.590 enumera cinco fechas: 1º de enero, 1º de mayo, 18 de julio, 25 de agosto y 25 de diciembre. En ellas se cobra como si se trabajara y, si se trabaja, corresponde doble paga. Carnaval y Semana de Turismo son feriados comunes en el régimen general; un convenio puede mejorar ese piso. La lista del artículo 18 no permite clasificar cualquier asueto o día especial: hay que leer la disposición que lo establece y a quién alcanza.',
      },
      {
        heading: 'Si sos mensual',
        body: 'En un feriado pago que no trabajás, cobrás tu sueldo normal: ya está incluido, no hay descuento ni agregado. Si lo trabajás, corresponde el sueldo habitual más un día adicional, que se calcula dividiendo el sueldo mensual entre 30. En un feriado común, en cambio, cobrás tu sueldo tanto si la empresa cierra como si trabajás: no hay adicional por ese día. Esa es la asimetría que sorprende a mucha gente cuando compara el recibo de julio con el de Semana de Turismo.',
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
        body: 'Para una remuneración variable, el MTSS indica tomar el promedio de lo ganado en los doce últimos días anteriores al feriado. Su explicación no lo define como las últimas doce jornadas efectivamente trabajadas ni detalla cómo combinar componentes fijos y variables. Si tu recibo mezcla ambos, pedí el desglose de la liquidación y contrastalo con el régimen aplicable. Para trabajadores rurales, la fuente también remite al Decreto 216/012.',
      },
      {
        heading: 'Por qué algunos feriados se corren al lunes y otros no',
        body: 'La Ley 16.805 estableció que los feriados que caen martes o miércoles se trasladan al lunes anterior, y los que caen jueves o viernes al lunes siguiente; los que caen sábado, domingo o lunes se mantienen. Pero hay una lista de excepciones que se observan siempre en su fecha, sin importar el día de la semana: Carnaval y Semana de Turismo, 1º y 6 de enero, 1º de mayo, 19 de junio, 18 de julio, 25 de agosto, 2 de noviembre y 25 de diciembre —lista que la Ley 17.414 amplió—. Notá que los cinco feriados pagos están todos dentro de las excepciones: nunca se mueven. La ley aclara además que el traslado no afecta el derecho del trabajador a su descanso semanal.',
      },
      {
        heading: 'Carnaval y Semana de Turismo: revisá el convenio',
        body: 'Carnaval y Semana de Turismo son feriados comunes en el régimen general, no fechas pagas del artículo 18 de la Ley 12.590. Por ese régimen, el mensual que trabaja cobra su sueldo sin adicional y el jornalero cobra el jornal simple. Si el convenio aplicable reconoce una condición más favorable, corresponde considerar esa regla. La respuesta no se decide sólo mirando el calendario: necesitás saber cómo cobrás y qué convenio rige tu actividad.',
      },
    ],
    faqs: [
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
        body: 'La conversación sobre trabajo no registrado casi siempre empieza con una sospecha —"me paga por fuera", "nunca vi un recibo"— y se resuelve con un dato que podés mirar vos mismo. El BPS publica tu historia laboral nominada: en los servicios en línea para trabajadores, con usuario personal, se consultan los aportes y su distribución, y se obtiene la constancia de historia laboral. Ahí ves mes a mes qué empresa te declaró, con qué salario y con cuántos días o jornales. Cobrar en efectivo no es lo mismo que no estar declarado: hay empleadores que pagan en mano y declaran igual. El único modo de saberlo es mirar la historia.',
      },
      {
        heading: 'Qué se puede denunciar en el BPS y con qué respaldo',
        body: 'El BPS habilita a los trabajadores dependientes a denunciar diferencias en su historia laboral nominada: actividades no declaradas, remuneraciones declaradas por un importe menor al percibido, y diferencias en jornales, días trabajados o en las fechas de inicio y fin del vínculo. El servicio en línea se llama "Denunciar diferencias de salarios y actividades no declaradas" y también puede presentarse presencialmente en las oficinas. Alcanza a actividades desde el 1º de abril de 1996, que es desde cuándo corre la historia laboral nominada, y pide documentación que respalde el reclamo: recibos de sueldo, sentencias o documentos públicos o privados que acrediten el incumplimiento.',
      },
      {
        heading: 'La Inspección del Trabajo atiende, pero solo si seguís trabajando ahí',
        body: 'La otra ventanilla es la Inspección General del Trabajo, que recibe denuncias por incumplimientos de la normativa laboral y donde, en condiciones generales y ambientales, la denuncia es anónima. El límite que conviene conocer antes de ir: ese servicio está previsto para personas trabajadoras en actividad, con el vínculo vigente. Si ya te fuiste de la empresa, el camino no es la denuncia sino el reclamo de los créditos, con la conciliación previa del Ministerio como paso obligatorio antes de un juicio. Las tres puertas —Inspección, BPS y conciliación— resuelven cosas distintas y no se reemplazan entre sí; el detalle de cada una, con la escala de sanciones y los requisitos, está en nuestra página dedicada.',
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
        body: 'No es solo la jubilación futura, aunque sea lo primero que se nombra. La historia laboral es la que acredita los períodos y los sueldos con los que después se calculan las prestaciones: sin registro no hay período computado ni sueldo de referencia. Y los amparos que dependen de estar en actividad declarada —seguro de desempleo, subsidio por enfermedad, asignaciones— se tramitan sobre esa misma base. Por eso el costo del "arreglo" de cobrar un poco más en mano rara vez está del lado del trabajador cuando se lo mira en el largo plazo: lo que se ahorra en aportes se paga después, en prestaciones que no se pueden pedir.',
      },
      {
        heading: 'Que no te declaren no borra lo que te deben',
        body: 'Es la confusión más frecuente y la más costosa: creer que sin recibos no hay nada que reclamar. Los créditos laborales —sueldo, aguinaldo, licencia, salario vacacional, indemnización cuando corresponde— se reclaman por el mismo camino que cualquier otro trabajador, y los plazos son los mismos: un año desde el día siguiente al cese para la acción y cinco años hacia atrás para los créditos, según la Ley 18.091, con la solicitud de audiencia de conciliación ante el MTSS interrumpiendo la prescripción. Lo que cambia sin registro es la prueba, no el derecho: por eso vale la pena juntar desde ya mensajes, planillas, testigos, transferencias y cualquier constancia que ubique fechas y montos.',
      },
      {
        heading: 'Lo que no vas a encontrar acá',
        body: 'No prometemos en cuánto tiempo se resuelve un expediente: depende del caso y de la oficina, y cualquier número sería inventado. Tampoco repetimos que el trabajador "no tiene ninguna responsabilidad", porque es una frase de titular que no ayuda a decidir nada. Lo verificable y útil es esto: podés ver tu historia laboral, podés denunciar las diferencias con documentación desde 1996, la Inspección te atiende mientras estés en actividad y, hayan declarado o no, los créditos se reclaman con los plazos de la Ley 18.091. La escala de sanciones al empleador y el detalle de cada trámite están en la página de denuncia, con la norma citada.',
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
