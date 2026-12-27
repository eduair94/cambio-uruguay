// 2026-11-22: usuario-personal-bps-uruguay. Media docena de páginas del sitio mandan al lector a
// hacer algo «con tu Usuario personal BPS» —la historia laboral, los recibos, la devolución de
// FONASA— y ninguna explicaba cómo se saca; el autocompletado uruguayo lo pide así («cómo
// realizar usuario bps», «servicios en línea bps», «servicios en línea dgi»). Verificado el
// 2026-11-22 contra el BPS (fichas 11444 «Solicitar Usuario personal BPS» y 18292 la activación,
// 9170 el acceso, 20814 el cambio de correo, 23496 la baja, 12138 la asistencia, 10004 las apps,
// 11438 y 12728 para qué sirve, la pantalla de ingreso del portal y el formulario «Restablecer mi
// contraseña»), la ficha de BPS Personas en Google Play, ID Uruguay (la tabla de métodos),
// AGESIC (crear y elevar el Usuario gub.uy, la videollamada), la DGI en gub.uy (identidades
// digitales y Usuario DGI) y el Consulado General en Asunción. Los dos datos que ninguna otra
// página del sitio publica: que el usuario NO se saca por internet, y que el portal web del BPS
// tiene una segunda puerta con ID Uruguay cuyo nivel intermedio sí se consigue por videollamada.
// Las cifras, los pasos y las citas viven en `utils/usuarioBps.ts` y esta guía las compone.
import type { Guide } from './guides'
import {
  DGI_IDENTITIES,
  DGI_USER_DGI,
  IDUY_METHODS,
  IDUY_RAISE_LEVEL,
  IDUY_VIDEOCALL_HOURS,
  UBPS_ACTIVATION_LINK_DAYS,
  UBPS_ADULT_REQUIREMENTS,
  UBPS_AGENTS_ONLY_IN_2024_NOTE,
  UBPS_APP_FEATURES,
  UBPS_APP_LOGIN,
  UBPS_EXTERNAL_AGENTS,
  UBPS_FAQ,
  UBPS_GAPS,
  UBPS_OFFICE_HOURS,
  UBPS_PASSWORD_MIN_CHARS,
  UBPS_PASSWORD_WARNING,
  UBPS_PHONES,
  UBPS_RESET_FIELDS,
  UBPS_RESET_LINK_HOURS,
  UBPS_ROUTES,
  UBPS_SERVICES,
  UBPS_SMS_CODE_DAYS,
  UBPS_SMS_CODE_MAX_REQUESTS,
  UBPS_SOURCES,
  UBPS_SUPPORT_EMAIL,
  UBPS_VERIFIED_AT,
} from './usuarioBps'

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

const fecha = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number]
  return `${day === 1 ? '1.º' : day} de ${MESES[month - 1]} de ${year}`
}

/** «a, b y c», para listas que la prosa lee de corrido. */
const enumerar = (items: readonly string[], conjuncion = 'y') =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} ${conjuncion} ${items.at(-1)}`

/** Primera letra en minúscula, para meter un ítem de lista dentro de una oración. */
const enMinuscula = (s: string) => `${s.charAt(0).toLowerCase()}${s.slice(1)}`

const locales = UBPS_EXTERNAL_AGENTS.join(', ')
const [videollamada, firmaDigital, presencial] = IDUY_RAISE_LEVEL as [string, string, string]

export const usuarioBpsGuide: Guide = {
  slug: 'usuario-personal-bps-uruguay',
  title: 'Usuario BPS: en Abitab, Red Pagos o ANDA',
  description:
    'En persona: cédula, correo y celular en Abitab, Red Pagos, ANDA o el BPS, y lo activás por mail y SMS. Al portal web también se entra con ID Uruguay.',
  tag: 'BPS',
  updatedAt: '2026-11-22',
  sections: [
    {
      heading: 'Qué es y para qué lo vas a necesitar',
      body: 'Es tu usuario único del BPS para entrar a los servicios en línea que requieren registro. Por eso aparece en tantas páginas de este sitio como el primer paso de otra cosa.',
      blocks: [
        {
          type: 'text',
          text: 'El BPS lo define como «un usuario único e intransferible para cada persona física que permite acceder a los servicios en línea que requieren registro».',
        },
        {
          type: 'list',
          items: [
            '**Cómo reconocerlos:** en la web, esos servicios llevan un candado.',
            '**Cuándo se habilitan:** los que son para trabajadores, jubilados y pensionistas quedan habilitados solos en el momento en que activás el usuario.',
            `**Qué podés hacer, entre otras cosas:** ${UBPS_SERVICES.map(enMinuscula).join('; ')}.`,
          ],
        },
      ],
      links: [
        { label: 'Cómo ver tu historia laboral', to: '/guias/historia-laboral-bps-uruguay' },
        { label: 'Devolución de FONASA', to: '/devolucion-fonasa-uruguay' },
      ],
    },
    {
      heading: 'Dónde se saca: en persona, con cédula, correo y celular',
      body: `Se saca en persona. Si sos mayor de edad, vas a ${locales} o a una sucursal del BPS con tres cosas: ${enumerar(UBPS_ADULT_REQUIREMENTS.map(enMinuscula))}.`,
      blocks: [
        {
          type: 'list',
          items: [
            '**Por internet:** el BPS no publica una forma de sacarlo. La ficha dice que la modalidad es presencial, y el botón «Registrarme» del portal lleva a esa misma ficha.',
            `**Oficinas del BPS de Montevideo:** no hace falta reservar cita, según el buscador de lugares del propio trámite, ${UBPS_OFFICE_HOURS}.`,
            '**Los demás casos:** cada uno tiene su lugar y sus papeles. La tabla los ordena tal como los despliega la ficha.',
          ],
        },
        {
          type: 'text',
          text: 'Fijate bien qué correo das: ahí llegan el enlace para activar el usuario, el enlace para restablecer la contraseña y los recibos de cobro que manda el BPS.',
        },
        {
          type: 'note',
          tone: 'info',
          title: 'Locales que ya no figuran',
          text: `Una nota del BPS de enero de 2024 nombraba además ${enumerar(UBPS_AGENTS_ONLY_IN_2024_NOTE)}. La ficha vigente, actualizada el 17 de marzo de 2026, ya no los nombra. Si pensás ir a uno de esos, preguntá antes.`,
        },
      ],
      table: {
        headers: ['Tu caso', 'Dónde', 'Qué llevás'],
        rows: UBPS_ROUTES.map(route => [route.quien, route.donde, route.que]),
      },
    },
    {
      heading: 'Después del local: lo activás vos, por correo y por SMS',
      body: 'En el local se inicia la solicitud; la activación la terminás vos, con un enlace que llega a tu correo y, si declaraste un celular uruguayo, un código por SMS.',
      blocks: [
        {
          type: 'steps',
          headings: false,
          steps: [
            {
              title: 'Abrí el primer correo',
              text: `Llega al correo que declaraste, con un enlace a la web del BPS que vale ${UBPS_ACTIVATION_LINK_DAYS} días. Si no lo ves, buscalo en correo no deseado o spam.`,
            },
            {
              title: 'Pedí el código',
              text: `Tocá «Solicitar» y te llega por SMS al celular que declaraste. Vale ${UBPS_SMS_CODE_DAYS} días y lo podés pedir hasta ${UBPS_SMS_CODE_MAX_REQUESTS} veces.`,
            },
            {
              title: 'Validá y aceptá',
              text: 'Ingresá el código, tocá «Validar» y aceptá los términos y condiciones.',
            },
            {
              title: 'Creá la contraseña',
              text: 'Te llega un segundo correo con el enlace para crearla.',
            },
          ],
        },
        {
          type: 'text',
          text: 'Si declaraste un celular extranjero, los pasos del SMS no existen: pasás directo del enlace a los términos y condiciones.',
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Si se vence el primer enlace',
          text: 'Hay que iniciar la solicitud de nuevo.',
        },
      ],
    },
    {
      heading: 'La otra puerta: entrar al portal con ID Uruguay',
      body: 'Sí, podés entrar con ID Uruguay, pero para la mayoría de los trámites en línea del Estado el Usuario gub.uy tiene que estar en nivel intermedio. El que creás solo en la web arranca en básico.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Dos caminos de ingreso:** «Ingresar con usuario personal BPS» y, debajo, «Ingresar con Cédula Electrónica o Usuario gub.uy».',
            '**El segundo:** te manda a ID Uruguay, el sistema de identificación digital del Estado, donde elegís con qué identificarte.',
            '**La cédula:** aparece ahí como «documento nacional de identidad», que es como ID Uruguay la llama ahora.',
            '**Quién pide el nivel intermedio:** lo aclara AGESIC para la mayoría de esos trámites, «como por ejemplo los de BPS y DGI».',
          ],
        },
        {
          type: 'text',
          text: `El intermedio también se consigue sin salir de tu casa. ${videollamada} El horario de atención para agendarla es ${IDUY_VIDEOCALL_HOURS}.`,
        },
        {
          type: 'list',
          items: [`**Otra forma:** ${firmaDigital}`, `**Otra forma:** ${presencial}`],
        },
        {
          type: 'note',
          tone: 'info',
          title: 'Dos límites',
          text: `La app BPS Personas pide en su ficha de la tienda ${UBPS_APP_LOGIN}, o sea el Usuario personal. Y el BPS no publica qué servicios de la web aceptan ID Uruguay y cuáles exigen su propio usuario.`,
        },
      ],
      table: {
        headers: [
          'Método de ID Uruguay',
          'Nivel',
          'Qué necesitás',
          'Vigencia',
          '¿Sirve para el BPS?',
        ],
        rows: IDUY_METHODS.map(method => [
          method.metodo,
          method.nivel,
          method.necesitas,
          method.vigencia,
          method.alcanzaParaBps ? 'Sí' : 'No: hay que elevarlo a intermedio',
        ]),
      },
    },
    {
      heading: 'Olvidé la contraseña, o cambié de correo',
      body: 'Si olvidaste la contraseña, tocá «Olvidé mi contraseña» en la pantalla de ingreso y te mandan un enlace al correo asociado al usuario. Si ya no tenés ese correo, depende de si sabés la contraseña.',
      blocks: [
        {
          type: 'list',
          items: [
            `**Qué te pide:** se abre el servicio «Restablecer mi contraseña», que te pide ${enumerar(UBPS_RESET_FIELDS)}.`,
            `**Cuánto vale el enlace:** ${UBPS_RESET_LINK_HOURS} horas. Si se vence, hay que pedir otro.`,
            `**La contraseña nueva:** al menos ${UBPS_PASSWORD_MIN_CHARS} caracteres. El formulario rechaza una que ya hayas usado antes.`,
          ],
        },
        {
          type: 'table',
          caption: 'Si ya no tenés ese correo',
          headers: [{ title: 'Tu caso' }, { title: 'Qué hacer' }],
          rows: [
            [
              'Tenés la contraseña',
              'Cambiás el correo vos en el portal, en el campo «Correo electrónico Contrato»',
            ],
            [
              'No tenés la contraseña',
              'Vas a una oficina del BPS con la cédula vigente y en buen estado',
            ],
            [
              'No tenés la contraseña y estás en el exterior',
              'Vas al consulado habilitado más cercano, con el documento con el que estás registrado',
            ],
          ],
        },
      ],
    },
    {
      heading: 'Si el usuario quedó bloqueado o lo usa otra persona',
      body: 'Si quedó bloqueado, podés restablecer la contraseña, escribir a soporte o llamar al BPS. Si otra persona lo está usando, existe el trámite presencial «Bajar Usuario personal».',
      blocks: [
        {
          type: 'list',
          items: [
            `**Correo de soporte:** ${UBPS_SUPPORT_EMAIL}`,
            `**Teléfonos:** ${UBPS_PHONES.celular} desde celular, ${UBPS_PHONES.fijo} desde fijo o ${UBPS_PHONES.exterior} desde el exterior, ${UBPS_PHONES.horario} h.`,
            '**Lo que no se sabe del bloqueo:** el BPS no publica cuántos intentos fallidos lo traban ni un trámite propio para destrabarlo.',
          ],
        },
        {
          type: 'list',
          items: [
            '**Quién va a darlo de baja:** el titular, o un apoderado general registrado en el BPS.',
            '**Qué se lleva:** la cédula vigente y una nota que diga que querés darlo de baja y el motivo detallado, por ejemplo, uso indebido o gestiones que no autorizaste.',
            '**Si hay denuncia penal o judicial:** se agrega una copia.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'Regla del portal',
          text: `Está escrita arriba del formulario de ingreso: «${UBPS_PASSWORD_WARNING}».`,
        },
      ],
    },
    {
      heading: 'La app BPS Personas',
      body: `Es la aplicación del BPS para el celular, en Android y en iPhone, y se usa con el mismo usuario: su ficha en Google Play dice que «es requisito contar con ${UBPS_APP_LOGIN}». El BPS la relanzó con un diseño nuevo el 19 de diciembre de 2024. Según su página de aplicaciones, con ella podés ${enumerar(UBPS_APP_FEATURES.map(enMinuscula))}.`,
      links: [{ label: 'Otras apps útiles en Uruguay', to: '/apps-utiles-uruguay' }],
    },
    {
      heading: 'No es la clave de la DGI',
      body: 'No: la DGI tiene su propio portal y el Usuario personal BPS no está en su lista. Lo que te abre las dos puertas es un Usuario gub.uy en nivel intermedio.',
      blocks: [
        {
          type: 'text',
          text: 'Es la confusión más común, porque los dos organismos hablan de «servicios en línea».',
        },
        {
          type: 'list',
          items: [
            `**Personas:** entran a la DGI con una de cuatro identidades digitales, que son ${enumerar(DGI_IDENTITIES)}.`,
            `**Empresas que no son unipersonales y quien tiene número de identificación extranjera:** para ellos queda el «Usuario DGI» de siempre. Se entra con ${DGI_USER_DGI}.`,
            '**Contribuyentes del IASS:** pueden usar cualquiera de las dos formas.',
          ],
        },
        {
          type: 'list',
          items: [
            '**La clave de DGI:** en sus guías, que siguen publicadas, la DGI escribe que esas identidades «van a sustituir progresivamente a la clave de DGI».',
            '**Usuario gub.uy obtenido sólo por autorregistro web:** según esas guías no alcanza. Hay que elevarlo, igual que para el BPS.',
          ],
        },
      ],
      links: [
        { label: 'Certificado único de la DGI', to: '/certificado-unico-dgi-uruguay' },
        { label: 'Declaración de IRPF', to: '/declaracion-de-irpf-uruguay' },
      ],
    },
    {
      heading: 'Lo que esta guía no publica',
      body: `${UBPS_GAPS.join(' ')} Preferimos decirlo antes que inventar una cifra. Las fuentes se leyeron el ${fecha(UBPS_VERIFIED_AT)} y están todas enlazadas abajo.`,
    },
  ],
  steps: [
    {
      name: 'Juntá la cédula, un correo y un celular',
      text: 'La cédula vigente y en buen estado, un correo que uses y que no esté asociado a otro usuario, y un número de celular.',
    },
    {
      name: `Andá a ${locales} o al BPS`,
      text: 'Si sos mayor de edad, cualquiera de esos lugares sirve. Los menores, los apoderados y quien lo pide por otra persona tienen que ir a una sucursal del BPS.',
    },
    {
      name: 'Abrí el enlace del correo',
      text: `Llega al correo que declaraste y vale ${UBPS_ACTIVATION_LINK_DAYS} días; si no lo ves, buscalo en correo no deseado o spam.`,
    },
    {
      name: 'Pedí el código por SMS y validalo',
      text: `Con «Solicitar» te llega el código al celular: vale ${UBPS_SMS_CODE_DAYS} días y lo podés pedir hasta ${UBPS_SMS_CODE_MAX_REQUESTS} veces. Con un celular extranjero este paso no existe.`,
    },
    {
      name: 'Aceptá los términos y creá la contraseña',
      text: 'Después de aceptar los términos y condiciones te llega un segundo correo con el enlace para generar la contraseña.',
    },
    {
      name: 'Entrá a los servicios en línea',
      text: 'En la web del BPS, por «Ingresar con usuario personal BPS», o en la app BPS Personas, con el usuario y la contraseña.',
    },
  ],
  faqs: UBPS_FAQ.map(item => ({ q: item.question, a: item.answer })),
  related: [
    { label: 'Cómo ver tu historia laboral', to: '/guias/historia-laboral-bps-uruguay' },
    { label: 'Certificados del BPS', to: '/certificados-bps-uruguay' },
    { label: 'Fecha de cobro del BPS', to: '/fecha-de-cobro-bps-uruguay' },
    { label: 'Devolución de FONASA', to: '/devolucion-fonasa-uruguay' },
    { label: 'Apps útiles en Uruguay', to: '/apps-utiles-uruguay' },
    { label: 'Certificado único de la DGI', to: '/certificado-unico-dgi-uruguay' },
    { label: 'Declaración de IRPF', to: '/declaracion-de-irpf-uruguay' },
  ],
  sources: UBPS_SOURCES.map(source => ({ ...source })),
}
