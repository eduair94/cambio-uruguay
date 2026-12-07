// Cómo se entra a los servicios en línea de la DGI: datos de las guías de la DGI en gub.uy,
// leídos el 2026-12-07. Lo compone `utils/guideServiciosEnLineaDgi.ts`.

export const DGI_ONLINE_VERIFIED_AT = '2026-12-07'

/** Las cuatro identidades digitales con las que entran las personas. */
export interface DgiIdentity {
  name: string
  how: string
  presential: boolean
}

export const DGI_ONLINE_IDENTITIES: readonly DgiIdentity[] = Object.freeze([
  {
    name: 'Usuario gub.uy (antes ID Uruguay)',
    how: 'Lo creás en la web, pero el autorregistro queda en nivel básico y no entra a la DGI: hay que elevarlo a intermedio en una oficina de la DGI o un Punto de Atención Ciudadana, por videollamada o con firma digital.',
    presential: true,
  },
  {
    name: 'Identidad Mobile Abitab',
    how: 'Bajás la app y en un local de Abitab completás el registro y verifican tu identidad.',
    presential: true,
  },
  {
    name: 'TuID Antel',
    how: 'Se inicia en un local de Antel habilitado; después validás el correo, activás usuario y clave y bajás la app.',
    presential: true,
  },
  {
    name: 'Cédula de identidad electrónica',
    how: 'Con un lector de tarjetas y el PIN de la cédula. No pide verificación presencial aparte.',
    presential: false,
  },
])

/** Quién entra con qué, del cuadro de «Acceso a servicios en línea de DGI». */
export const DGI_ONLINE_ACCESS_ROWS: readonly (readonly [string, string, string])[] = Object.freeze(
  [
    [
      'Identidad digital',
      'Personas con IRPF o IASS, titulares de empresas unipersonales y quien actúa por roles (por ejemplo, un contador)',
      'Todo, salvo lo que lleva timbre profesional',
    ],
    [
      'Usuario DGI sin contrato (RUC o NIE y clave)',
      'Empresas con RUC que no son unipersonales, contribuyentes del IASS y personas con NIE',
      'Todo, salvo lo que lleva timbre profesional',
    ],
    [
      'Usuario DGI con contrato de adhesión',
      'Empresas con RUC que no son unipersonales',
      'También los trámites con timbre profesional',
    ],
  ]
)

/** Lo que la DGI deja usar sin ser usuario registrado («Servicios en línea disponibles»). */
export const DGI_ONLINE_OPEN_SERVICES: readonly string[] = Object.freeze([
  'armar el boleto de pago 2908',
  'calcular multas y recargos',
  'pedir el certificado único NO CEDE y CEDE',
  'consultar un certificado de residencia fiscal por su código verificador',
  'consultar el valor de patente de un vehículo',
])

/** Lo que aparece una vez que entrás (identidad digital o clave). */
export const DGI_ONLINE_LOGGED_SERVICES: readonly string[] = Object.freeze([
  'la bandeja de comunicaciones',
  'tus datos del Registro Único Tributario y sus modificaciones',
  'los pagos, las declaraciones enviadas y las devoluciones',
  'las retenciones y los certificados de crédito',
  'la asignación de roles a otra persona',
])

/** Datos de la clave sin contrato (RUC no unipersonal, NIE o IASS). */
export const DGI_KEY = Object.freeze({
  where:
    'Abitab, Red Pagos o las oficinas de la DGI (en Montevideo, Av. Fernández Crespo 1534, subsuelo B)',
  form: 'Constancia de Solicitud de Clave (formulario 6903)',
  activationHours: 1,
  maxAtAgents: 2,
  rucDocs:
    'la tarjeta de RUC (formulario 2/504) o la constancia de inscripción (6351) —si no la tenés, la fecha de inicio de la empresa— y la cédula original de quien va',
  nieDocs: 'tu documento de identidad',
})

export const DGI_OFFICE_HOURS = Object.freeze({
  montevideo: 'lunes a viernes de 9:30 a 16:15',
  interior: 'lunes a viernes de 9:15 a 16:00',
})

export interface DgiOnlineSource {
  label: string
  url: string
  publisher: string
}

const GUB = 'https://www.gub.uy/direccion-general-impositiva'

export const DGI_ONLINE_SOURCES: readonly DgiOnlineSource[] = Object.freeze([
  {
    label:
      'Acceso a servicios en línea de DGI (identidad digital, Usuario DGI y cuadro de accesos)',
    url: `${GUB}/comunicacion/publicaciones/acceso-servicios-linea-dgi`,
    publisher: 'DGI',
  },
  {
    label: 'Obtención de una identidad digital para acceder a servicios en línea de DGI',
    url: `${GUB}/comunicacion/publicaciones/obtencion-identidad-digital-para-acceder-servicios-linea-dgi`,
    publisher: 'DGI',
  },
  {
    label: 'Cómo obtener una clave sin contrato (formulario 6903, límite de claves, extravío)',
    url: `${GUB}/comunicacion/publicaciones/obtener-clave-sin-contrato`,
    publisher: 'DGI',
  },
  {
    label: 'Doble factor de autenticación para ingresar con Usuario gub.uy (19/10/2025)',
    url: `${GUB}/comunicacion/noticias/doble-factor-autenticacion-para-ingresar-servicios-linea-mediante-usuario`,
    publisher: 'DGI',
  },
  {
    label: 'Servicios en línea disponibles (con y sin usuario registrado)',
    url: `${GUB}/comunicacion/publicaciones/servicios-linea-disponibles`,
    publisher: 'DGI',
  },
  {
    label: 'Información disponible en los servicios en línea de DGI',
    url: `${GUB}/comunicacion/publicaciones/informacion-disponible-servicios-linea-dgi`,
    publisher: 'DGI',
  },
])
