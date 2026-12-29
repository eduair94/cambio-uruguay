// What each ficha of `/mejores-garantias-de-alquiler-uruguay/<garantia>` says beyond its figures: the
// requirements, how it ends, what people tell and the sources. The figures and the score live in
// `rentGuarantees.ts`; nothing here repeats a number that is computed there.
//
// `says` paraphrases public threads, never quotes them nor names who wrote them, and every line links
// the thread it comes from. They are opinions, and the page says so.
//
// PURE module: no Vue or Nuxt, relative imports only.

import type { PageSource } from './pageSeo'
import type { GuaranteeId } from './rentGuarantees'

export interface GuaranteeCopy {
  /** The name people type in the search box. */
  search: string
  /** The answer, in one or two sentences. */
  verdict: string
  bestFor: string
  pros: readonly string[]
  cons: readonly string[]
  requirements: readonly { who: string; what: string }[]
  /** What it answers for before the owner. */
  covers: readonly string[]
  /** How it ends, step by step. */
  leaving: readonly string[]
  says: readonly { text: string; thread: string; date: string }[]
  sources: readonly PageSource[]
}

/** The steps every insurer shares: the policy lives until the termination reaches it. */
const policyExit = (send: string): string[] => [
  'Acordá con el dueño el día de entrega y sacá fotos de todo antes de darle las llaves.',
  'Firmen los dos la rescisión en el mismo momento en que entregás las llaves.',
  send,
  'Pedí que te confirmen la baja por escrito y mirá que no te sigan debitando.',
]

const thread = (id: string) => `https://www.reddit.com/r/uruguay/comments/${id}/`

export const GUARANTEE_COPY: Readonly<Record<GuaranteeId, GuaranteeCopy>> = Object.freeze({
  cgn: {
    search: 'Contaduría',
    verdict:
      'Si podés pedirla, es la que conviene: cuesta menos que cualquier aseguradora y es la que más te respalda si la casa tiene problemas.',
    bestFor: 'Funcionarios públicos, jubilados y empleados de empresas inscriptas en su registro.',
    pros: [
      'La más barata: sólo una comisión mensual, sin cuota de socio.',
      'Acepta un alquiler de hasta la mitad de tu sueldo nominal.',
      'No admite viviendas con humedades ni instalación eléctrica precaria.',
      'Si te cobran roturas al irte, podés pedir una segunda inspección.',
      'No te la pueden negar por estar en el clearing (Ley 20.212).',
    ],
    cons: [
      'No es para cualquiera: si tu empresa no está inscripta, no entrás.',
      'El trámite es con agenda y suele llevar más días que una aseguradora.',
      'Al dueño también le cobran la comisión. En Reddit, algunos dicen que la evitan por lo que paga de roturas.',
    ],
    requirements: [
      { who: 'Funcionario público', what: '6 meses de antigüedad' },
      {
        who: 'Empleado privado',
        what: '6 meses, y que tu empresa esté en el registro del servicio',
      },
      { who: 'Jubilado o pensionista', what: 'Sin antigüedad mínima publicada' },
      { who: 'Todos', what: 'Cédula y el Informe de Líquido Disponible, que lo da tu trabajo' },
    ],
    covers: [
      'Le paga el alquiler al dueño el primer día hábil del mes, cobre o no.',
      'Consumos impagos: hasta un año hacia atrás. Al inquilino le suman 10 %.',
      'Roturas: según la tasación de su inspector.',
      'Al dueño le descuenta el IRPF.',
    ],
    leaving: [
      'Agendá la rescisión en el Servicio de Garantía de Alquileres.',
      'Entregá la casa vacía y las llaves donde firmaste, y pedí el recibo con la fecha.',
      'Un inspector tasa las roturas y te avisan el resultado.',
      'Si no estás de acuerdo, tenés 5 días hábiles para pedir una segunda inspección.',
    ],
    says: [
      {
        text: 'Pudo irse a los ocho meses por humedad, con la cláusula de la garantía y sin pelear con el dueño.',
        thread: thread('101ci7s'),
        date: '2023-01-03',
      },
      {
        text: 'Alquila así desde 2015 y dice que es la que menos complica para rescindir.',
        thread: thread('1py78xs'),
        date: '2025-12-29',
      },
      {
        text: 'Alguien que alquila su casa cuenta que le reconocieron $ 2.000 por arreglos de $ 60.000.',
        thread: thread('1rb6o1v'),
        date: '2026-02-22',
      },
    ],
    sources: [
      {
        label: 'Alquiler por Contaduría: requisitos y costo',
        url: 'https://www.gub.uy/tramites/alquiler-contaduria-general-nacion',
        publisher: 'gub.uy',
      },
      {
        label: 'Preguntas frecuentes para inquilinos',
        url: 'https://www.gub.uy/ministerio-economia-finanzas/politicas-y-gestion/inquilinos',
        publisher: 'Ministerio de Economía',
      },
      {
        label: 'Derechos y obligaciones del inquilino',
        url: 'https://www.gub.uy/ministerio-economia-finanzas/garantia-de-alquileres/derechos-obligaciones-del-inquilino',
        publisher: 'Ministerio de Economía',
      },
    ],
  },
  anda: {
    search: 'ANDA',
    verdict:
      'De las que menos sueldo piden, y dice por escrito que acepta gente en el clearing. La cuota de socio la hace cara en alquileres bajos.',
    bestFor: 'Quien no llega con el sueldo a una aseguradora, o está en el clearing.',
    pros: [
      'Mira el sueldo nominal, no el líquido: con el mismo recibo alcanzás un alquiler más alto.',
      'Podés sumar ingresos de familiares o amigos.',
      'Pagás todos los meses, sin una póliza anual de golpe.',
      'Inspecciona la vivienda antes del contrato y al terminar.',
    ],
    cons: [
      'Hay que ser socio, y la cuota pesa más cuanto más barato es el alquiler.',
      'Te descuenta el alquiler del sueldo antes de que lo cobres.',
      'Al irte tenés que darte de baja también como socio.',
      'Algunos dueños no la aceptan: les cobra 3 % y les retiene el IRPF.',
    ],
    requirements: [
      { who: 'Empleado privado', what: '4 meses de antigüedad' },
      { who: 'Funcionario público', what: 'Presupuestado, con un mes trabajado' },
      { who: 'Jubilado o pensionista', what: 'Sin antigüedad' },
      {
        who: 'Independiente',
        what: 'Certificado de ingresos, los últimos 3 pagos de BPS y DGI, y garante o depósito',
      },
      { who: 'Todos', what: 'Ser socio, cédula y 3 recibos (6 si cobrás comisiones)' },
    ],
    covers: [
      'Le paga el alquiler al dueño todos los meses, también si vos no pagás.',
      'Consumos impagos de hasta 12 meses atrás.',
      'Roturas: según su propia tabla, después de una inspección.',
      'Liquida el IRPF del dueño.',
    ],
    leaving: [
      'El contrato mínimo es de un año. Acordá la fecha con el dueño.',
      'Firmá la rescisión en ANDA y entregá las llaves ahí.',
      'El dueño tiene 72 horas hábiles para reclamar roturas; un inspector las valúa.',
      'Pedí la baja como socio el mismo día, si no vas a usar otro servicio.',
    ],
    says: [
      {
        text: 'Accedió con ANDA, sin sumar a nadie, a un alquiler para el que las aseguradoras le pedían más de $ 100.000 de ingresos.',
        thread: thread('1stps7h'),
        date: '2026-04-24',
      },
      {
        text: 'Al entregar el apartamento le dijeron que tenía que seguir pagando tres meses de cuota social.',
        thread: thread('1sfaky6'),
        date: '2026-04-07',
      },
      {
        text: 'Se le cayó parte del techo y sólo pudo rescindir cuando un arquitecto de la Intendencia declaró la casa inhabitable.',
        thread: thread('1ulzi8l'),
        date: '2026-07-03',
      },
    ],
    sources: [
      {
        label: 'Garantía de alquiler: requisitos del inquilino',
        url: 'https://anda.com.uy/garantia-de-alquiler/inquilino/',
        publisher: 'ANDA',
      },
      {
        label: 'Simulador de la garantía y cuota social',
        url: 'https://anda.com.uy/garantia-de-alquiler/simulador/',
        publisher: 'ANDA',
      },
      {
        label: 'Preguntas frecuentes del propietario',
        url: 'https://anda.com.uy/garantia-de-alquiler/propietario/preguntas-frecuentes/',
        publisher: 'ANDA',
      },
    ],
  },
  porto: {
    search: 'Porto Seguro',
    verdict:
      'La aseguradora que más avisos piden por su nombre y la de mejor asistencia en casa. No es la más barata y rechaza a quien está en el clearing.',
    bestFor: 'Quien quiere la garantía que más dueños aceptan, y tiene el clearing limpio.',
    pros: [
      'Es la aseguradora que más avisos nombran.',
      'Cerrajero, sanitario, electricista y vidriero sin costo, las 24 horas.',
      'Hasta 12 cuotas sin recargo con tarjeta.',
      'Suma ingresos de hasta 5 personas y estudia la solicitud en el día.',
    ],
    cons: [
      'La póliza se renueva sola cada año hasta que el dueño firma la rescisión.',
      'Si alguno de los que firman está en el clearing, la rechaza.',
      'En Reddit varios cuentan que no interviene cuando la casa tiene problemas.',
    ],
    requirements: [
      { who: 'Empleado', what: '3 meses en el mismo trabajo y 3 recibos (6 si es variable)' },
      { who: 'Jubilado o pensionista', what: 'El último recibo' },
      { who: 'Profesional independiente', what: '6 meses de actividad' },
      { who: 'Unipersonal', what: '1 año de actividad' },
      { who: 'Dueño de una empresa', what: '2 años' },
    ],
    covers: [
      'Alquileres impagos: hasta 36 meses.',
      'Roturas: hasta 5 alquileres.',
      'Gastos comunes, impuestos y consumos: del 25 al 30 % del alquiler por mes.',
      'Abogados y desalojo.',
    ],
    leaving: policyExit('Mandá el formulario de rescisión firmado a alquiler@portoseguro.com.uy.'),
    says: [
      {
        text: 'Usó varias veces al electricista y al plomero de la asistencia, y le sirvió de mediadora en un reclamo.',
        thread: thread('1ywn3cz'),
        date: '2026-12-29',
      },
      {
        text: 'La dueña nunca dio de baja la póliza y le siguieron cobrando después de mudarse.',
        thread: thread('1mttgss'),
        date: '2025-08-18',
      },
      {
        text: 'Le devolvieron la parte del año que no usó, aunque menos de lo que esperaba.',
        thread: thread('1uoa9ep'),
        date: '2026-07-05',
      },
    ],
    sources: [
      {
        label: 'Garantía de alquiler: cobertura y preguntas frecuentes',
        url: 'https://www.portoseguro.com.uy/garantia-de-alquiler',
        publisher: 'Porto Seguro',
      },
      {
        label: 'Simulador del costo',
        url: 'https://www.portoseguro.com.uy/cotizador-alquiler',
        publisher: 'Porto Seguro',
      },
      {
        label: 'Documentos y antigüedad que pide',
        url: 'https://www.portoseguro.com.uy/modalidad-de-contratacion-alquiler',
        publisher: 'Porto Seguro',
      },
    ],
  },
  sura: {
    search: 'SURA',
    verdict:
      'La segunda aseguradora más pedida en los avisos. Es la de peor saldo en Reddit: las quejas son por humedad, por la atención y por la baja.',
    bestFor: 'Estudiantes, y quien encontró un dueño que sólo acepta SURA o Porto.',
    pros: [
      'Es la segunda aseguradora que más avisos nombran.',
      'Tiene un plan para estudiantes, con alquileres de hasta $ 55.000.',
      'Incluye un seguro de accidentes de hasta $ 150.000 para los que viven en la casa.',
      'Asistencia en casa las 24 horas: 3 veces por rubro, hasta $ 1.500 cada una.',
    ],
    cons: [
      'No publica el precio, el sueldo que pide ni qué hace con el clearing.',
      'Sólo el dueño puede pedir que la póliza no se renueve.',
      'Dice que las humedades se arreglan entre vos y el dueño.',
      'A los extranjeros les pide 18 meses de residencia y 1 año de trabajo.',
    ],
    requirements: [
      { who: 'Empleado', what: '3 recibos de sueldo (6 si es variable)' },
      { who: 'Empleado extranjero', what: '18 meses de residencia y 1 año de trabajo' },
      { who: 'Estudiante', what: 'Constancia de estudio y el ingreso de un familiar directo' },
      { who: 'Independiente', what: '1 año, con certificado de ingresos de 12 meses' },
      { who: 'Jubilado o pensionista', what: 'Tener menos de 80 años y el último recibo' },
    ],
    covers: [
      'Alquileres impagos: hasta 24 meses.',
      'Roturas: hasta 5 alquileres.',
      'Gastos comunes: hasta 35 % del alquiler por mes.',
      'OSE, UTE y gas: hasta 6 meses. También el desalojo.',
    ],
    leaving: policyExit('Mandá la rescisión firmada por los dos a garantia@segurossura.com.uy.'),
    says: [
      {
        text: 'Entregó las llaves por mensaje, la dueña dejó de contestar y sin su firma le siguieron cobrando.',
        thread: thread('1mtsad2'),
        date: '2025-08-18',
      },
      {
        text: 'La casa de un familiar se llenó de humedad y la garantía no hizo nada.',
        thread: thread('1g2t9t5'),
        date: '2024-10-13',
      },
      {
        text: 'Alguien que alquila su casa la usó y no tuvo problemas.',
        thread: thread('1556t2i'),
        date: '2023-07-22',
      },
    ],
    sources: [
      {
        label: 'Garantía de alquiler para personas',
        url: 'https://www.segurossura.com.uy/garantia-de-alquiler-personas/',
        publisher: 'Seguros SURA',
      },
    ],
  },
  mapfre: {
    search: 'Mapfre',
    verdict:
      'Una de las coberturas más completas para el dueño y una lista larga de servicios para vos. No publica el precio: pedí cotización antes de decidir.',
    bestFor: 'Quien se muda y va a usar los servicios: armado de muebles, limpieza, instalaciones.',
    pros: [
      'Dice por escrito que cancela en el momento con la rescisión firmada.',
      'Asistencia amplia: armado de muebles, calefón, limpieza por mudanza y más.',
      'Se hace todo por internet y te preaprueba sin tener la casa elegida.',
      'Suma ingresos de hasta 5 personas. Tiene un plan para estudiantes.',
    ],
    cons: [
      'No publica el precio ni las cuotas.',
      'Muchos avisos nombran a Porto o a SURA y no a Mapfre.',
      'Su oficina central tiene la nota más baja en Google.',
    ],
    requirements: [
      { who: 'Empleado', what: '3 meses y el último recibo (6 si es variable)' },
      { who: 'Independiente o empresa', what: '1 año y certificado de ingresos' },
      { who: 'Jubilado o pensionista', what: 'El último recibo' },
      { who: 'Estudiante', what: 'De 18 a 26 años, inscripto en educación terciaria' },
    ],
    covers: [
      'Alquileres impagos: hasta 36 meses.',
      'Roturas: hasta 6 alquileres.',
      'Gastos comunes, OSE, UTE y gas: hasta 3 alquileres cada uno.',
      'Abogados y desalojo.',
    ],
    leaving: policyExit('Mandale a Mapfre la nota de rescisión que está en su página, firmada.'),
    says: [
      {
        text: 'Se la aprobaron de un día para el otro y no tuvo que usarla.',
        thread: thread('yl6aez'),
        date: '2022-11-03',
      },
      {
        text: 'Se enteró al año de que tenía que volver a pagar $ 17.000 aunque su contrato era de dos.',
        thread: thread('1sdxoph'),
        date: '2026-04-06',
      },
      {
        text: 'La eligió por ser la más barata que le cotizaron: $ 10.000 por un alquiler de $ 14.500.',
        thread: thread('1pom2jh'),
        date: '2025-12-17',
      },
    ],
    sources: [
      {
        label: 'Garantía de alquiler de vivienda',
        url: 'https://www.mapfre.com.uy/garantia-de-alquiler/alquiler-de-vivienda/',
        publisher: 'Mapfre',
      },
      {
        label: 'Garantía de alquiler para estudiantes',
        url: 'https://www.mapfre.com.uy/garantia-de-alquiler/alquiler-para-estudiantes/',
        publisher: 'Mapfre',
      },
    ],
  },
  sbi: {
    search: 'SBI',
    verdict:
      'La aseguradora más barata de las que publican el precio. Pocos avisos la nombran, así que preguntale al dueño antes de pedirla.',
    bestFor: 'Quien encontró un aviso que dice «aseguradoras» y quiere pagar lo mínimo.',
    pros: [
      'La más barata entre las aseguradoras con precio publicado.',
      'Hasta 10 cuotas sin recargo.',
      'Responde en menos de 24 horas hábiles, todo por internet.',
      'Suma ingresos de hasta 5 personas.',
    ],
    cons: [
      'Casi ningún aviso la nombra: el dueño puede no conocerla.',
      'Cubre menos que las otras: 24 meses y roturas de hasta 3 alquileres.',
      'Hay muy pocas experiencias contadas.',
    ],
    requirements: [
      { who: 'Empleado', what: '3 meses y el último recibo (6 si es variable)' },
      { who: 'Independiente o unipersonal', what: '1 año y certificado de contador' },
      { who: 'Jubilado o pensionista', what: 'El último recibo' },
    ],
    covers: [
      'Alquileres impagos: hasta 24 meses.',
      'Roturas: hasta 3 alquileres.',
      'Gastos comunes e impuestos: 25 % del alquiler por mes, hasta 24 meses.',
      'OSE, UTE y gas: hasta 6 meses. También el desalojo.',
    ],
    leaving: policyExit('Mandale a SBI la rescisión firmada por los dos.'),
    says: [
      {
        text: 'Comparó simuladores para un alquiler de $ 30.000 y fue la más barata.',
        thread: thread('1qba5ug'),
        date: '2026-01-13',
      },
      {
        text: 'Alguien que alquila su casa aceptó SBI y quedó conforme con el servicio.',
        thread: thread('1qba5ug'),
        date: '2026-05-04',
      },
      {
        text: 'Alguien no la recomienda, sin contar por qué.',
        thread: thread('1x4u253'),
        date: '2026-10-13',
      },
    ],
    sources: [
      {
        label: 'Garantía de alquiler, con simulador',
        url: 'https://sbi.uy/seguros-personales/garantia-alquiler/',
        publisher: 'SBI Seguros',
      },
    ],
  },
  sancor: {
    search: 'Sancor',
    verdict:
      'Publica el precio en su página y es de las que más cubren al dueño. Buena segunda opción si no te aceptan SBI.',
    bestFor: 'Estudiantes del interior, y quien quiere mostrarle al dueño una cobertura alta.',
    pros: [
      'Precio publicado, con IVA y hasta 10 cuotas sin interés.',
      'Cubre 36 meses y roturas de hasta 6 alquileres: fácil de defender ante el dueño.',
      'Plan para estudiantes de otra localidad: $ 15.000 de alquiler por cada uno, hasta tres.',
      'Reintegra hasta $ 2.000 por instalar calefón, lavarropas o lavavajillas.',
    ],
    cons: [
      'Pocos avisos la nombran.',
      'Suma ingresos de hasta 3 integrantes de la familia, no de amigos.',
      'La solicitud va por correo.',
    ],
    requirements: [
      { who: 'Empleado mensual', what: '3 meses y 3 recibos' },
      { who: 'Jornalero', what: '3 meses y 6 recibos' },
      { who: 'Independiente', what: 'Informe de contador de los últimos 12 meses' },
      { who: 'Jubilado o pensionista', what: 'El último recibo' },
      { who: 'Estudiante', what: 'Ser de otra localidad y estar inscripto' },
    ],
    covers: [
      'Alquileres impagos: hasta 36 meses.',
      'Roturas: hasta 6 alquileres.',
      'Gastos comunes, impuestos y saneamiento: 25 % del alquiler por mes.',
      'OSE, UTE y gas: otro 25 % por mes.',
    ],
    leaving: policyExit('Mandale a Sancor la rescisión firmada por los dos.'),
    says: [
      {
        text: 'Fue la más barata «por goleada» cuando alquiló, con una promoción encima.',
        thread: thread('1qba5ug'),
        date: '2026-01-13',
      },
      {
        text: 'Facturaba al exterior con menos de un año de unipersonal y le pidieron un depósito.',
        thread: thread('1lkk5ot'),
        date: '2025-09-02',
      },
    ],
    sources: [
      {
        label: 'Garantía de alquiler: costo, cobertura y requisitos',
        url: 'https://www.sancorseguros.com.uy/garantia-de-alquiler/ct-9/',
        publisher: 'Sancor Seguros',
      },
    ],
  },
  bse: {
    search: 'BSE',
    verdict:
      'El banco de seguros del Estado, con cotizador público y un precio bonificado. Casi ningún aviso la nombra, pero entra donde dice «aseguradoras».',
    bestFor: 'Quien quiere una aseguradora conocida y a buen precio.',
    pros: [
      'Cotizador público: ves el precio y el sueldo que piden en el momento.',
      'Dice por escrito que cancela enseguida con la rescisión firmada.',
      'Asistencia amplia: cerrajero, sanitario, electricista, armado de muebles, calefón y aire.',
      'Hasta 10 cuotas sin recargo con tarjeta y suma ingresos de hasta 4 personas.',
    ],
    cons: [
      'El precio bajo es una bonificación: preguntá si sigue en la renovación.',
      'No la dan si estás en seguro de paro al pedirla.',
      'Se pide con un corredor, no por la página.',
    ],
    requirements: [
      { who: 'Empleado', what: 'Recibos de sueldo; no estar en seguro de paro' },
      {
        who: 'Independiente',
        what: 'Informe de contador del último año y certificados de BPS y DGI',
      },
      { who: 'Todos', what: 'Chequeo de tu historial de crédito' },
    ],
    covers: [
      'Hasta 36 alquileres por incumplimientos de cualquier tipo.',
      'Gastos comunes, impuestos, OSE, UTE, gas y roturas.',
      'Abogados y desalojo.',
    ],
    leaving: policyExit('Mandale la rescisión firmada a tu corredor o al BSE.'),
    says: [
      {
        text: 'Quien la tenía sintió que la póliza se desentiende de los problemas de la casa.',
        thread: thread('1uvc9he'),
        date: '2026-07-14',
      },
    ],
    sources: [
      {
        label: 'Seguro de garantía de alquiler, con cotizador',
        url: 'https://www.bse.com.uy/portal-comercial/seguros/garantia-de-alquiler/',
        publisher: 'BSE',
      },
    ],
  },
  surco: {
    search: 'Surco',
    verdict:
      'Funciona parecido a ANDA pero sin cuota de socio: descuenta el alquiler del sueldo y le paga al dueño el 15 de cada mes. No publica el precio.',
    bestFor: 'Empleados y jubilados que quieren el descuento por recibo sin hacerse socios.',
    pros: [
      'Mira el sueldo nominal, no el líquido.',
      'Todo por internet, con respuesta en 24 horas hábiles.',
      'La mejor nota en Google de todas.',
      'Al dueño le cubre los gastos comunes sin tope y no le cobra.',
    ],
    cons: [
      'No publica el precio ni las cuotas.',
      'Muy pocos avisos la nombran.',
      'Obliga a usar su modelo de contrato.',
    ],
    requirements: [
      { who: 'Empleado', what: '6 meses y 3 recibos (6 si es variable)' },
      { who: 'Independiente', what: '1 año y certificado de contador' },
      { who: 'Dueño de una empresa', what: '2 años' },
      { who: 'Jubilado o pensionista', what: 'El último recibo' },
      { who: 'Todos', what: 'Revisión de antecedentes y clearing' },
    ],
    covers: [
      'Alquileres impagos: hasta 36 meses.',
      'Gastos comunes: sin tope.',
      'Otras obligaciones del inquilino, como los consumos.',
      'Liquida el IRPF del dueño.',
    ],
    leaving: policyExit('Mandale a Surco el acta de rescisión firmada por los dos.'),
    says: [
      {
        text: 'Cuenta que se resolvió todo por WhatsApp en el día, con muy buena atención.',
        thread: thread('1qba5ug'),
        date: '2026-05-04',
      },
    ],
    sources: [
      {
        label: 'Garantía de alquiler: requisitos y cobertura',
        url: 'https://www.surco.com.uy/garantia-de-alquiler/',
        publisher: 'Surco Seguros',
      },
    ],
  },
  zurich: {
    search: 'Zurich Santander',
    verdict:
      'Tiene sentido si ya sos cliente del Santander: puede estar preaprobada sin presentar ingresos. Si no, hay otras con precio publicado.',
    bestFor: 'Clientes del Banco Santander.',
    pros: [
      'Puede estar preaprobada si sos cliente del Santander.',
      '12 cuotas con tarjeta, y también financia la comisión inmobiliaria.',
      'Asistencia en casa: 3 veces al año por rubro, hasta $ 1.500 cada una.',
      'No pone tope al monto del alquiler.',
    ],
    cons: [
      'No publica el precio ni cuánto sueldo pide.',
      'Muy pocos avisos la nombran.',
      'Pide 6 meses de antigüedad, el doble que otras.',
    ],
    requirements: [
      { who: 'Empleado', what: '6 meses y 3 recibos (6 si es variable)' },
      { who: 'Independiente', what: '12 meses y certificado de ingresos' },
      { who: 'Cliente del Santander', what: 'Puede no tener que presentar ingresos' },
    ],
    covers: [
      'Alquileres impagos: hasta 24 meses.',
      'Roturas: hasta 5 alquileres.',
      'Gastos comunes e impuestos: hasta 30 % del alquiler por mes.',
      'OSE, UTE y gas: hasta 25 % por mes. También el desalojo.',
    ],
    leaving: policyExit('Completá el formulario de cancelación que está en su página.'),
    says: [],
    sources: [
      {
        label: 'Seguro de garantía de alquiler',
        url: 'https://www.zurichsantander.com.uy/seguros/garantia-alquiler',
        publisher: 'Zurich Santander',
      },
      {
        label: 'Coberturas y condiciones',
        url: 'https://santander.com.uy/todos-los-seguros/garantia-de-alquiler',
        publisher: 'Santander',
      },
    ],
  },
  'san-cristobal': {
    search: 'San Cristóbal',
    verdict:
      'Te deja llegar a un alquiler algo más alto que las otras aseguradoras, porque toma el 35 % del ingreso. Casi ningún aviso la nombra.',
    bestFor: 'Quien queda apenas corto de sueldo para una aseguradora.',
    pros: [
      'Toma hasta el 35 % del ingreso líquido; casi todas toman el 30.',
      'Emite la póliza en 24 horas hábiles.',
      'Asistencia en casa las 24 horas.',
      'De las mejores notas en Google.',
    ],
    cons: [
      'No publica el precio.',
      'Hasta 6 cuotas; otras llegan a 10 o 12.',
      'Revisa el clearing y la calificación en el Banco Central.',
    ],
    requirements: [
      { who: 'Empleado', what: '3 recibos de sueldo (6 si es variable)' },
      { who: 'Independiente', what: 'Certificado de ingresos o declaración jurada de DGI' },
      { who: 'Microempresario', what: '2 años' },
      { who: 'Jubilado', what: 'El último recibo' },
    ],
    covers: [
      'Alquileres impagos: hasta 24 meses.',
      'Roturas: hasta 5 alquileres.',
      'Gastos comunes, impuestos y consumos: del 20 al 25 %.',
      'Abogados y desalojo.',
    ],
    leaving: policyExit('Mandale a San Cristóbal la rescisión firmada por los dos.'),
    says: [],
    sources: [
      {
        label: 'Garantía de alquiler: requisitos y cobertura',
        url: 'https://www.sancristobalseguros.com.uy/institucional/garantia-de-alquiler/',
        publisher: 'San Cristóbal Seguros',
      },
    ],
  },
  fideciu: {
    search: 'FIDECIU',
    verdict:
      'Se pide a través de una inmobiliaria y mira caso a caso a quien está en el clearing. No publica cuánto cuesta: que te lo den por escrito antes de firmar.',
    bestFor: 'Quien alquila por inmobiliaria y no entra en una aseguradora.',
    pros: [
      'Mira el sueldo nominal: hasta el 40 %.',
      'Estar en el clearing no te deja afuera: lo analizan.',
      'Te precalifica en el día y emite en 48 horas.',
    ],
    cons: [
      'No publica el precio.',
      'Se tramita por una inmobiliaria.',
      'Quedás afiliado a COMAG al firmar.',
      'Hay muy pocas experiencias contadas.',
    ],
    requirements: [
      { who: 'Empleado', what: '6 meses y 3 recibos (6 si no sos mensual)' },
      { who: 'Jubilado o pensionista', what: 'El último recibo; toma hasta el 30 %' },
      {
        who: 'Independiente',
        what: 'Certificado de ingresos de 12 meses, BPS y DGI al día y un depósito como aval',
      },
    ],
    covers: [
      'Le paga el alquiler al dueño el octavo día hábil del mes.',
      'OSE, gastos comunes e impuestos municipales.',
      'Roturas: no publica el tope.',
    ],
    leaving: [
      'Avisale a la inmobiliaria la fecha en que te vas.',
      'Entregá la casa con el inventario del ingreso en la mano y sacá fotos.',
      'Firmá la rescisión y pedí una copia.',
      'Preguntá si tenés que darte de baja en COMAG.',
    ],
    says: [
      {
        text: 'Dice que nunca tuvo problemas: revisan el contrato y al final reciben las llaves.',
        thread: thread('1pprdev'),
        date: '2025-12-18',
      },
    ],
    sources: [
      {
        label: 'Condiciones para obtener la garantía',
        url: 'https://www.fideciu.uy/requisitos-garantia-alquiler/',
        publisher: 'FIDECIU',
      },
    ],
  },
  fga: {
    search: 'Fondo de Garantía',
    verdict:
      'La garantía del Estado para quien no entra por Contaduría. La comisión es la misma, pero pide un depósito al empezar y cubre sólo alquileres bajos.',
    bestFor: 'Hogares con ingresos formales medios o bajos, y jóvenes de 18 a 29 años.',
    pros: [
      'La misma comisión del 3 % que Contaduría.',
      'Acepta independientes con 3 meses de ingresos.',
      'Tolera hasta 4 deudas en el clearing si están refinanciadas.',
      'Los jóvenes tienen un tope más alto y la mitad del depósito.',
    ],
    cons: [
      'Cubre alquileres de hasta 18 UR (21 en vivienda promovida; 22,5 para jóvenes).',
      'Pide un depósito por única vez del 24 % de la garantía.',
      'El trámite empieza con una entrevista agendada.',
      'Casi ningún aviso la nombra: preguntá si toman la de Contaduría.',
    ],
    requirements: [
      { who: 'Todos', what: 'Más de 18 años y 3 meses seguidos de ingresos' },
      { who: 'El hogar', what: 'Entre 15 y 100 UR de ingreso líquido formal' },
      { who: 'Todos', what: 'No tener una vivienda en el mismo departamento' },
    ],
    covers: [
      'Es la misma fianza de Contaduría: el dueño cobra todos los meses.',
      'Tenés 120 días para encontrar la vivienda desde que te dan el certificado.',
    ],
    leaving: [
      'Es el mismo trámite que Contaduría: agendá la rescisión en el servicio.',
      'Entregá las llaves contra recibo, con la casa vacía.',
      'Si te cobran roturas que no son, pedí la segunda inspección en 5 días hábiles.',
      'Para volver a pedirla tenés que estar sin deudas de alquiler.',
    ],
    says: [],
    sources: [
      {
        label: 'Fondo de Garantía de Alquiler',
        url: 'https://www.anv.gub.uy/fondo-de-garantia-de-alquiler',
        publisher: 'Agencia Nacional de Vivienda',
      },
      {
        label: 'Garantía de alquiler: trámite',
        url: 'https://www.gub.uy/tramites/garantia-alquiler',
        publisher: 'gub.uy',
      },
    ],
  },
})
