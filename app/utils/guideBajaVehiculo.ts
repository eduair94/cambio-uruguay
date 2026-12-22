// 2026-12-22: dar-de-baja-un-vehiculo-uruguay. Datos fechados en `utils/bajaVehiculo.ts`.
import {
  BAJA_INTENDENCIAS,
  BAJA_VEHICULO_SLUG,
  BAJA_VEHICULO_SOURCES,
  BAJA_VEHICULO_VERIFIED_AT,
  CHAPAS_2026,
  CHAPAS_2027,
  DIAS_AVISO_ASEGURADORA,
  DIAS_AVISO_MONTEVIDEO,
  bajaPesos,
} from './bajaVehiculo'
import type { Guide } from './guides'

export const bajaVehiculoGuide: Guide = {
  slug: BAJA_VEHICULO_SLUG,
  title: 'Dar de baja un vehículo: requisitos y costo',
  description:
    'Cómo dar de baja un auto en Uruguay: qué pide y cuánto cobra cada intendencia, qué deudas hay que pagar antes y qué hacer si lo vendés para repuestos.',
  tag: 'AUTOS',
  updatedAt: BAJA_VEHICULO_VERIFIED_AT,
  sections: [
    {
      heading: 'La respuesta corta: se hace en la intendencia y sin deudas',
      body: 'La baja se pide en la intendencia donde está empadronado el vehículo. Hay que tener paga la patente, las multas y los convenios, y entregar las chapas y la libreta. En Montevideo, Maldonado y San José no se cobra. Esta tabla junta lo que publican las cinco intendencias en las que encontramos una ficha; en las demás hay que consultar en la oficina de tránsito antes de ir.',
      table: {
        headers: ['Departamento', 'Trámite', 'Qué pide', 'Costo'],
        rows: BAJA_INTENDENCIAS.map(item => [
          item.departamento,
          item.tramite,
          item.requisitos,
          item.costo,
        ]),
        links: Object.fromEntries(BAJA_INTENDENCIAS.map(item => [item.tramite, item.url])),
      },
    },
    {
      heading: 'Baja definitiva o chapas en depósito: no es lo mismo',
      body: `La baja es definitiva: el Texto Ordenado del SUCIVE la define como el retiro del vehículo de la circulación, y circular después es una infracción. Si sólo querés dejar de usarlo un tiempo, lo que existe es entregar las chapas en depósito. Para volver a circular se pagan chapas y libreta nuevas: el juego de chapas de auto sale ${bajaPesos(CHAPAS_2026)} en 2026 y ${bajaPesos(CHAPAS_2027)} en 2027. Dejarlo guardado en el garaje no sirve: mientras las chapas sigan vigentes, que el auto no se use no es motivo para no pagar la patente.`,
      links: [
        {
          label: 'Cuánto se paga de patente',
          to: '/calculadora-de-patente-uruguay',
        },
      ],
    },
    {
      heading: 'En Montevideo: agenda, gratis y con plazo si fue un choque o un hurto',
      body: `La intendencia pide agendarse, o iniciarlo por correo a bajas.vehiculos@imm.gub.uy. Firma el titular, no hace falta llevar el auto a inspección, y si las chapas o la libreta no aparecen se presenta la denuncia policial. Si el auto quedó destruido o te lo robaron, tenés ${DIAS_AVISO_MONTEVIDEO} días para avisar; contalos desde el día del hecho. Avisando a tiempo dejás de pagar patente desde el mes siguiente, y pasarse del plazo tiene una multa equivalente a la patente del año. Si ya habías pagado el año entero, la devolución es otro trámite, también gratis.`,
    },
    {
      heading: 'Además de la intendencia: el Registro de Automotores',
      body: 'La Ley 16.871 dice que quien desarma, desguaza o retira definitivamente un vehículo lo comunica al Registro Nacional de Automotores con el título. El Registro da de baja el padrón, devuelve el título con la anotación y le avisa a la intendencia. Es un paso notarial: preguntale a un escribano cuánto te cobra. Las fichas municipales que leímos no lo nombran, así que preguntalo vos.',
      links: [{ label: 'El título del auto', to: '/guias/titulo-del-auto-uruguay' }],
    },
    {
      heading: 'Si lo vendés a un desarmadero o para repuestos',
      body: 'Entregar el auto y cobrar no te saca del registro: mientras figure a tu nombre, la patente y las multas te siguen llegando a vos. Tenés dos caminos. Uno es dar la baja vos, con las chapas en la mano, y vender después los restos. El otro es que el comprador haga la transferencia; en Montevideo, además, el vendedor puede iniciar el cambio de titular. Sea cual sea, dejá la venta por escrito, con fecha, datos del comprador y los números de motor y chasis, y no entregues las chapas ni la libreta sin una constancia.',
      links: [
        { label: 'Desarmaderos por departamento', to: '/desarmaderos-de-autos-uruguay' },
        {
          label: 'Cuánto se pide por autos para repuestos',
          to: '/repuestos-de-autos-uruguay?tipo=vehiculos',
        },
        { label: 'Cómo transferir un auto', to: '/guias/transferir-un-auto-uruguay' },
      ],
    },
    {
      heading: 'Si el seguro te lo pagó por destrucción total',
      body: `Cuando la aseguradora se queda con los restos para venderlos, la Ley 20.353 la obliga a retirar la chapa y la libreta y mandarlas a la intendencia antes de la venta. También tiene ${DIAS_AVISO_ASEGURADORA} días para avisar la destrucción total al Registro. Que te hayan pagado no quiere decir que la baja ya esté hecha: pedile a la aseguradora la constancia y verificá en el SUCIVE que la patente dejó de correr.`,
    },
    {
      heading: 'El seguro, después de la baja',
      body: 'El seguro obligatorio (SOA) es para vehículos que circulan: la ley excluye al que no se usa en la vía pública. Con la constancia de la baja, pedí por escrito la cancelación de tus seguros y preguntá si te devuelven algo del período que no vas a usar, porque depende de la aseguradora y de la póliza.',
      links: [{ label: 'Costos de tener un auto', to: '/guias/costos-de-tener-auto-uruguay' }],
    },
  ],
  steps: [
    {
      name: 'Consultá y pagá las deudas',
      text: 'Patente, multas, peajes y convenios. Con deudas pendientes no te dan la baja.',
    },
    {
      name: 'Juntá chapas, libreta y documento',
      text: 'Si falta alguna, hacé antes la denuncia policial. El trámite lo firma el titular.',
    },
    {
      name: 'Pedí la baja en tu intendencia',
      text: 'La del departamento donde está empadronado. Guardá la constancia que te dan.',
    },
    {
      name: 'Avisá al Registro de Automotores',
      text: 'Con el título y un escribano, como pide la Ley 16.871 para el vehículo que se desarma o se retira.',
    },
    {
      name: 'Cancelá los seguros y pedí lo que pagaste de más',
      text: 'El seguro se cancela por escrito. En Montevideo la devolución de patente es un trámite aparte.',
    },
  ],
  faqs: [
    {
      q: '¿Cuánto cuesta dar de baja un auto en Uruguay?',
      a: 'El trámite municipal es gratis en Montevideo, Maldonado y San José, y sale $ 145 en Lavalleja. Lo que puede salir caro es ponerse al día antes, porque piden patente y multas pagas. La comunicación al Registro de Automotores va con escribano, que cobra aparte.',
    },
    {
      q: '¿Puedo dar de baja un auto con deuda de patente?',
      a: 'No: el Texto Ordenado del SUCIVE, que rige en todo el país, pide que no haya deudas pendientes. Si la deuda es vieja, preguntá primero si una parte ya prescribió o si hay un convenio vigente.',
    },
    {
      q: '¿Si dejo el auto parado tengo que seguir pagando patente?',
      a: 'Sí, mientras tenga las chapas vigentes. Para cortarla hay que entregar las chapas en depósito o dar la baja definitiva.',
    },
    {
      q: '¿Se puede volver a circular después de la baja?',
      a: 'La baja total es permanente. Si pensás volver a usarlo, lo que te sirve es el depósito de chapas: para volver se pagan chapas y libreta nuevas, y la patente del bimestre en curso.',
    },
    {
      q: '¿Cuánto demora el trámite?',
      a: 'No encontramos un plazo publicado en ninguna de las fichas que leímos. Preguntalo al agendarte y pedí una constancia con la fecha en que lo iniciaste.',
    },
  ],
  related: [
    { label: 'Desarmaderos de autos', to: '/desarmaderos-de-autos-uruguay' },
    { label: 'Comprar un auto con deuda', to: '/comprar-auto-con-deuda-uruguay' },
    { label: 'Vender mi auto', to: '/vender-mi-auto-uruguay' },
  ],
  sources: BAJA_VEHICULO_SOURCES.map(source => ({ ...source })),
}
