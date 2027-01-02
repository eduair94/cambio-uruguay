// 2026-12-15: credencial-civica-uruguay. Datos fechados en `utils/credencialCivica.ts`.
import type { Guide } from './guides'
import {
  CREDENCIAL_COST,
  CREDENCIAL_OFFICES,
  CREDENCIAL_PERIOD,
  CREDENCIAL_PHOTO_YEARS,
  CREDENCIAL_SOURCES,
  CREDENCIAL_TRAMITES,
  CREDENCIAL_VERIFIED_AT,
} from './credencialCivica'

const costo = (pesos: number) => (pesos === 0 ? 'Gratis' : `$ ${pesos}, en efectivo`)

export const credencialCivicaGuide: Guide = {
  slug: 'credencial-civica-uruguay',
  title: 'Credencial cívica: costo y cómo sacarla',
  description: `La primera vez es gratis; renovarla por pérdida o robo y el traslado cuestan $ ${CREDENCIAL_COST.renovacion}. Sin agenda ni denuncia, y qué papeles llevar.`,
  tag: 'TRÁMITE',
  updatedAt: CREDENCIAL_VERIFIED_AT,
  sections: [
    {
      heading: 'La respuesta corta: gratis la primera vez, $ 200 después',
      body: `La Corte Electoral no cobra la credencial cívica por primera vez. La renovación, que es el trámite para reponerla si la perdiste, te la robaron o se rompió, cuesta $ ${CREDENCIAL_COST.renovacion}, y el traslado por cambio de domicilio, otros $ ${CREDENCIAL_COST.traslado}.`,
      blocks: [
        {
          type: 'list',
          items: [
            '**Cómo se pagan** la renovación y el traslado: en efectivo en la oficina, al hacer el trámite.',
            '**Sin agenda:** los tres trámites se atienden por orden de llegada.',
          ],
        },
        {
          type: 'text',
          text: 'Lo que se suele llamar «duplicado» es la renovación: la Corte Electoral no tiene otro trámite para reponerla.',
        },
      ],
      table: {
        headers: ['Trámite', 'Cuánto sale', 'Cuándo', 'Dónde', 'Qué llevar'],
        rows: CREDENCIAL_TRAMITES.map(t => [t.name, costo(t.cost), t.when, t.where, t.docs]),
      },
    },
    {
      heading: 'Por primera vez: quién tiene que sacarla y hasta cuándo',
      body: `Es obligatoria si naciste en Uruguay y cumplís 18 años al ${CREDENCIAL_PERIOD.mayoriaDeEdadAl} inclusive. La inscripción de este ciclo se cierra en ${CREDENCIAL_PERIOD.cierre}.`,
      blocks: [
        { type: 'text', text: 'No hace falta tener los 18 cumplidos el día del trámite. Llevás:' },
        {
          type: 'list',
          items: [
            '**Cédula u otro documento con foto**, con los mismos nombres y apellidos que tu partida de nacimiento.',
            '**Partida de nacimiento:** para este trámite es gratis. No la llevás si estás inscripto en el Registro Civil de Montevideo y hacés el trámite en Montevideo: la imprimen ahí.',
            '**Si sos ciudadano legal:** sumás la carta de ciudadanía, que tiene que tener más de tres años.',
          ],
        },
      ],
      links: [{ label: 'Ciudadanía legal uruguaya', to: '/guias/ciudadania-legal-uruguaya' }],
    },
    {
      heading: 'No te la dan en el momento: te dan un comprobante',
      body: 'La credencial no se entrega el día del trámite. Te dan un comprobante con la serie y el número que te asignaron, y la Corte Electoral dice que ese comprobante sirve para los trámites que piden la credencial, salvo el pasaporte. Si estás por sacar el pasaporte, hacé la credencial con tiempo.',
      links: [{ label: 'Cuánto sale el pasaporte', to: '/cuanto-sale-el-pasaporte-uruguayo' }],
    },
    {
      heading: 'La perdí o me la robaron: renovación',
      body: `Se hace en cualquier momento y en cualquier oficina electoral del país, sin importar en qué departamento estás inscripto. No hace falta denuncia policial, ni por pérdida ni por robo. Alcanza con un documento con tu nombre completo y foto, como la cédula, y los $ ${CREDENCIAL_COST.renovacion} en efectivo. La credencial nueva tiene tus mismos datos con una foto nueva, que vale como mucho ${CREDENCIAL_PHOTO_YEARS} años.`,
      links: [
        {
          label: 'Cuánto sale la cédula de identidad',
          to: '/cuanto-sale-la-cedula-de-identidad-uruguaya',
        },
      ],
    },
    {
      heading: 'Me mudé: traslado',
      body: `El traslado actualiza tu inscripción para que la serie de la credencial corresponda al departamento, la zona y el distrito donde vivís ahora. Puede ser dentro del mismo departamento o a otro, se hace en la oficina del departamento del domicilio nuevo, cuesta $ ${CREDENCIAL_COST.traslado} y, como la primera vez, se puede hacer hasta ${CREDENCIAL_PERIOD.cierre}.`,
    },
    {
      heading: 'Si no votaste en dos elecciones nacionales seguidas',
      body: 'La Corte Electoral excluye del registro como «no votante» a quien no votó en más de dos elecciones nacionales consecutivas. En ese caso no alcanza con renovar: hay que inscribirse de nuevo, como si fuera la primera vez, dentro del período de inscripción abierto.',
      links: [{ label: 'Multa por no votar', to: '/multa-por-no-votar-uruguay' }],
    },
    {
      heading: 'Dónde se hace',
      body: `En Montevideo, en ${CREDENCIAL_OFFICES.montevideo}. En el interior, en todas las Oficinas Electorales Departamentales y en las oficinas permanentes de ${CREDENCIAL_OFFICES.delegadas.join(', ').replace(/, ([^,]*)$/, ' y $1')}. La Corte Electoral también recorre el país con oficinas móviles, con un calendario que publica en su sitio. Para consultas, el teléfono es el ${CREDENCIAL_OFFICES.telefono}.`,
    },
  ],
  steps: [
    {
      name: 'Elegí el trámite',
      text: 'Primera vez si nunca la sacaste o te excluyeron por no votar; renovación si la perdiste, te la robaron o se rompió; traslado si te mudaste.',
    },
    {
      name: 'Juntá los papeles',
      text: 'Un documento con nombre completo y foto. La primera vez, también la partida de nacimiento, que es gratis para este trámite.',
    },
    {
      name: 'Andá a la oficina electoral',
      text: 'Sin agenda, por orden de llegada. La renovación en cualquier oficina; la primera vez y el traslado, en la del departamento donde vivís.',
    },
    {
      name: 'Pagá y guardá el comprobante',
      text: `Renovación y traslado, $ ${CREDENCIAL_COST.renovacion} en efectivo. El comprobante con tu serie y número sirve para casi todos los trámites mientras esperás la credencial, salvo el pasaporte.`,
    },
  ],
  faqs: [
    {
      q: '¿Cuánto sale la credencial cívica?',
      a: `La primera vez es gratis. La renovación (por pérdida, robo o deterioro) y el traslado cuestan $ ${CREDENCIAL_COST.renovacion} cada uno, en efectivo, al hacer el trámite.`,
    },
    {
      q: '¿Necesito hacer la denuncia si perdí la credencial?',
      a: 'No. La Corte Electoral no pide denuncia policial para renovarla por pérdida o robo.',
    },
    {
      q: '¿Hay que sacar número o agenda?',
      a: 'No: primera vez, renovación y traslado se atienden sin agenda, por orden de llegada.',
    },
    {
      q: '¿Me dan la credencial en el momento?',
      a: 'No. Te dan un comprobante con la serie y el número, que sirve para los trámites que piden la credencial salvo el pasaporte.',
    },
    {
      q: '¿Puedo renovarla en otro departamento?',
      a: 'Sí: la renovación se hace en cualquier oficina electoral, sin importar dónde estás inscripto. El traslado, en cambio, en el departamento del domicilio nuevo.',
    },
  ],
  related: [
    {
      label: 'Inscripciones 2027: UTU, liceo y facultad',
      to: '/guias/inscripciones-utu-liceo-y-facultad-uruguay',
    },
    { label: 'Multa por no votar', to: '/multa-por-no-votar-uruguay' },
    {
      label: 'Cuánto sale la cédula de identidad',
      to: '/cuanto-sale-la-cedula-de-identidad-uruguaya',
    },
  ],
  sources: CREDENCIAL_SOURCES.map(s => ({ ...s })),
}
