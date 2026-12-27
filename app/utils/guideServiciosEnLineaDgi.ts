// 2026-12-07: servicios-en-linea-dgi-uruguay. Datos fechados en `utils/serviciosEnLineaDgi.ts`.
import type { Guide } from './guides'
import {
  DGI_KEY,
  DGI_OFFICE_HOURS,
  DGI_ONLINE_ACCESS_ROWS,
  DGI_ONLINE_IDENTITIES,
  DGI_ONLINE_LOGGED_SERVICES,
  DGI_ONLINE_OPEN_SERVICES,
  DGI_ONLINE_SOURCES,
  DGI_ONLINE_VERIFIED_AT,
} from './serviciosEnLineaDgi'

const enMayuscula = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}.`
const enumerar = (items: readonly string[]) =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`

export const serviciosEnLineaDgiGuide: Guide = {
  slug: 'servicios-en-linea-dgi-uruguay',
  title: 'Servicios en línea de la DGI: cómo entrar',
  description:
    'Las personas entran con Usuario gub.uy, Abitab, TuID Antel o cédula electrónica; la clave queda para empresas, NIE e IASS. Y qué se hace sin usuario.',
  tag: 'DGI',
  updatedAt: DGI_ONLINE_VERIFIED_AT,
  sections: [
    {
      heading: 'La respuesta corta: si sos una persona, ya no es con la clave',
      body: 'Si entrabas con la cédula y la clave sin contrato, ahora tenés que tener una de cuatro identidades digitales. Excepciones: si sos contribuyente del IASS podés usar cualquiera de las dos formas, y si tenés NIE (número de identificación extranjera) seguís con la clave.',
      blocks: [
        {
          type: 'text',
          text: `Las cuatro son ${enumerar(DGI_ONLINE_IDENTITIES.map(i => i.name))}. La DGI escribe que esas identidades «van a sustituir progresivamente a la clave de DGI».`,
        },
        {
          type: 'list',
          items: [
            '**Con cualquiera de las cuatro** declarás el IRPF, mirás tus pagos y tus devoluciones y abrís la bandeja de comunicaciones.',
            '**La clave de siempre**, el «Usuario DGI», queda también para las empresas con RUC que no son unipersonales.',
          ],
        },
      ],
      table: {
        headers: ['Cómo entrás', 'Quién lo usa', 'Qué podés hacer'],
        rows: DGI_ONLINE_ACCESS_ROWS.map(row => [...row]),
      },
    },
    {
      heading: 'Cómo sacar la identidad digital',
      body: 'El trámite es gratis. Tres de las cuatro identidades piden que alguien verifique tu identidad en persona, una sola vez; la cédula electrónica no.',
      blocks: [
        {
          type: 'note',
          tone: 'warning',
          title: 'Usuario gub.uy creado en la web',
          text: 'La DGI aclara que los usuarios obtenidos por autorregistro web no están habilitados para sus servicios en línea, hasta que los elevás a nivel intermedio.',
        },
        {
          type: 'text',
          text: 'Si no querés salir de tu casa, esa elevación se puede hacer por videollamada.',
        },
      ],
      table: {
        headers: ['Identidad', 'Cómo se saca', '¿Verificación en persona?'],
        rows: DGI_ONLINE_IDENTITIES.map(i => [i.name, i.how, i.presential ? 'Sí' : 'No']),
      },
    },
    {
      heading: 'El doble factor del Usuario gub.uy',
      body: 'En octubre de 2025 la DGI anunció que AGESIC iba a exigir un segundo factor, de forma obligatoria y progresiva, en todas las cuentas de Usuario gub.uy de nivel intermedio, y que en 2026 sería obligatorio para todas. Se activa una sola vez.',
      blocks: [
        {
          type: 'text',
          text: 'Lo activás desde «Administrar tu Usuario gub.uy», en la opción «Doble factor de autenticación». Podés elegir entre:',
        },
        {
          type: 'list',
          items: ['**Código por correo.**', '**App de autenticación**, que es la que recomiendan.'],
        },
        {
          type: 'steps',
          headings: false,
          steps: [
            {
              title: 'Contraseña',
              text: 'Desde que lo activás, entrar a la DGI empieza por la contraseña.',
            },
            { title: 'Código', text: 'Ponés el código de verificación.' },
            {
              title: 'Rol',
              text: 'Elegís con qué rol entrás: vos mismo o la empresa que representás.',
            },
          ],
        },
      ],
    },
    {
      heading: 'La clave sin contrato: para empresas, NIE e IASS',
      body: `Si tu caso es una empresa con RUC que no es unipersonal, un NIE o el IASS, la clave se pide en ${DGI_KEY.where}.`,
      blocks: [
        {
          type: 'list',
          items: [
            `**Para una empresa** llevás ${DGI_KEY.rucDocs}.`,
            `**Con NIE o IASS** llevás ${DGI_KEY.nieDocs}.`,
            `**Qué te dan:** la ${DGI_KEY.form}, que trae la contraseña.`,
            `**Cuándo se habilita:** para NIE e IASS, la DGI indica ${DGI_KEY.activationHours === 1 ? 'una hora' : `${DGI_KEY.activationHours} horas`} después de pedida.`,
            `**Tope en Abitab y Red Pagos:** hasta ${DGI_KEY.maxAtAgents} claves; la tercera sólo en una oficina de la DGI.`,
            '**Si la perdés,** pedís otra con los mismos papeles. Cada clave nueva anula la anterior.',
          ],
        },
        {
          type: 'table',
          caption: 'Horario de las oficinas',
          headers: [{ title: 'Lugar' }, { title: 'Atención' }],
          rows: [
            ['Montevideo', `${DGI_OFFICE_HOURS.montevideo}`],
            ['Interior', `${DGI_OFFICE_HOURS.interior}`],
          ],
        },
      ],
    },
    {
      heading: 'Cuándo hace falta el contrato de adhesión',
      body: 'Para presentar las declaraciones y los trámites que llevan timbre profesional. No se pueden hacer con identidad digital ni con la clave sin contrato.',
      blocks: [
        {
          type: 'list',
          items: [
            '**Qué necesitás:** el Usuario DGI con contrato de adhesión, que es para empresas con RUC que no son unipersonales.',
            '**Cómo se paga el timbre:** con la factura de Antel o, según la DGI, con billetera electrónica, por ahora sólo del BROU.',
          ],
        },
        {
          type: 'note',
          tone: 'warning',
          title: 'No le des tu acceso al contador',
          text: 'Si necesitás que trabaje por vos, la DGI tiene un esquema de roles para darle permisos y que entre con su propia identidad.',
        },
      ],
      links: [{ label: 'Certificado único de la DGI', to: '/certificado-unico-dgi-uruguay' }],
    },
    {
      heading: 'Lo que se hace sin entrar, y lo que aparece adentro',
      body: 'El boleto 2908 se arma sin usuario, así que para pagar una cuota de IRPF no hace falta la identidad digital. Para ver si la DGI te devuelve IRPF, sí tenés que entrar.',
      blocks: [
        { type: 'text', text: 'Sin usuario registrado podés:' },
        { type: 'list', items: DGI_ONLINE_OPEN_SERVICES.map(enMayuscula) },
        { type: 'text', text: 'Una vez adentro aparecen:' },
        { type: 'list', items: DGI_ONLINE_LOGGED_SERVICES.map(enMayuscula) },
      ],
      links: [
        { label: 'Declaración de IRPF y devolución', to: '/declaracion-de-irpf-uruguay' },
        { label: 'Cómo funciona el IRPF', to: '/guias/como-funciona-el-irpf-uruguay' },
      ],
    },
  ],
  steps: [
    {
      name: 'Elegí la identidad digital',
      text: 'Usuario gub.uy, Identidad Mobile Abitab, TuID Antel o la cédula electrónica con lector. Cualquiera sirve para una persona.',
    },
    {
      name: 'Verificá tu identidad una vez',
      text: 'En un local habilitado o, para el Usuario gub.uy, por videollamada. El que creaste sólo en la web no alcanza hasta elevarlo a nivel intermedio.',
    },
    {
      name: 'Activá el doble factor',
      text: 'Desde «Administrar tu Usuario gub.uy»: código por correo o app de autenticación.',
    },
    {
      name: 'Entrá a los servicios en línea de la DGI',
      text: 'Contraseña, código y el rol con el que actuás. Para una empresa no unipersonal, con RUC y la clave del formulario 6903.',
    },
  ],
  faqs: [
    {
      q: '¿Puedo entrar a la DGI con la cédula y la clave de siempre?',
      a: 'Si sos una persona, no: la DGI cambió esa forma de entrar y ahora pide una identidad digital (Usuario gub.uy de nivel intermedio, Identidad Mobile Abitab, TuID Antel o cédula electrónica). La clave sigue para empresas con RUC que no son unipersonales, NIE e IASS.',
    },
    {
      q: '¿Por qué mi Usuario gub.uy no me deja entrar a la DGI?',
      a: 'Porque el que se crea sólo en la web queda en nivel básico, y la DGI no lo acepta. Hay que elevarlo a nivel intermedio en persona, por videollamada o con firma digital.',
    },
    {
      q: '¿Cuánto cuesta y cuánto tarda la clave de la DGI?',
      a: `La DGI no publica un costo de la clave sin contrato, y la identidad digital es gratis. Para NIE e IASS, la clave se habilita una hora después de pedida.`,
    },
    {
      q: 'Perdí la clave de la DGI, ¿qué hago?',
      a: `Pedís otra en Abitab, Red Pagos o la DGI con los mismos papeles; la nueva anula la anterior. En las redes de cobranza se sacan hasta ${DGI_KEY.maxAtAgents}, la tercera sólo en la DGI.`,
    },
    {
      q: '¿Necesito usuario para pagar IRPF?',
      a: 'No para armar el boleto de pago 2908: la DGI lo deja generar sin ser usuario registrado. El usuario hace falta para declarar y para ver pagos y devoluciones.',
    },
  ],
  related: [
    { label: 'Declaración de IRPF', to: '/declaracion-de-irpf-uruguay' },
    { label: 'Certificado único de la DGI', to: '/certificado-unico-dgi-uruguay' },
  ],
  sources: DGI_ONLINE_SOURCES.map(s => ({ ...s })),
}
