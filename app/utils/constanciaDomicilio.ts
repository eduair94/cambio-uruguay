// Constancia de domicilio: las tres vías y quién acepta otra cosa. Leído en IMPO y gub.uy el 2026-12-22.
// Lo compone `utils/guideConstanciaDomicilio.ts`.

export const CONSTANCIA_VERIFIED_AT = '2026-12-22'

/** Días que vale la Constancia Digital de Domicilio (Decreto 172/024, art. 6). */
export const CONSTANCIA_DIGITAL_DIAS = 30

/** Edad desde la que se puede hacer la declaración digital (Agesic). */
export const CONSTANCIA_DIGITAL_EDAD = 18

/** Plazo para retirar la constancia en la seccional desde que se inicia el trámite, en horas. */
export const CONSTANCIA_POLICIAL_HORAS = 24

/** Horario de las seccionales para este trámite, según la ficha del Ministerio del Interior. */
export const CONSTANCIA_POLICIAL_HORARIO = 'de 9 a 17'

/** Antigüedad máxima, en días, de la factura que acepta la DGI para el domicilio fiscal. */
export const DGI_FACTURA_DIAS = 60

/** Pena por declarar en falso, en meses de prisión (Código Penal, art. 239). */
export const FALSEDAD_MESES = Object.freeze({ min: 3, max: 24 })

export interface ViaConstancia {
  id: 'digital' | 'policial' | 'notarial'
  via: string
  costo: string
  demora: string
  vigencia: string
}

export const VIAS_CONSTANCIA: readonly ViaConstancia[] = Object.freeze([
  {
    id: 'digital',
    via: 'Declaración digital (Agesic)',
    costo: 'Gratis',
    demora: 'Por internet, sin ir a ningún lado',
    vigencia: `${CONSTANCIA_DIGITAL_DIAS} días`,
  },
  {
    id: 'policial',
    via: 'Seccional policial de tu zona',
    costo: 'Gratis',
    demora: `Se retira dentro de las ${CONSTANCIA_POLICIAL_HORAS} horas de iniciada`,
    vigencia: 'La ficha no publica un plazo',
  },
  {
    id: 'notarial',
    via: 'Certificado de un escribano',
    costo: 'Honorarios del escribano',
    demora: 'La que acuerdes',
    vigencia: 'La que exija quien lo pide',
  },
])

export const CONSTANCIA_SOURCES = Object.freeze([
  {
    label:
      'Decreto 172/024 (20/06/2024): declaración digital de domicilio sin costo, constancia de 30 días, mismos efectos que la presencial',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/172-2024',
  },
  {
    label:
      'Decreto 286/990 (22/06/1990): ante la Administración Central basta la declaración jurada del interesado',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/286-1990',
  },
  {
    label:
      'Solicitud de constancia de domicilio o certificado de vecindad: requisitos, costo, horario y retiro en la seccional (ficha del 30/10/2024)',
    publisher: 'Ministerio del Interior',
    url: 'https://www.gub.uy/tramites/solicitud-constancia-domicilio-certificado-vecindad',
  },
  {
    label:
      'Declaración digital de domicilio: quiénes pueden, qué identificación pide y qué valor tiene (29/01/2025)',
    publisher: 'Agesic',
    url: 'https://www.gub.uy/agencia-gobierno-electronico-sociedad-informacion-conocimiento/comunicacion/noticias/nuevo-servicio-linea-declaracion-digital-domicilio',
  },
  {
    label:
      'Cómo elevar el Usuario gub.uy de básico a intermedio: videollamada, firma digital o presencial (11/08/2026)',
    publisher: 'Agesic',
    url: 'https://www.gub.uy/agencia-gobierno-electronico-sociedad-informacion-conocimiento/politicas-y-gestion/elevar-nivel-seguridad-basica-intermedio-usuario-gubuy',
  },
  {
    label:
      'Constancia de declaración de domicilio real: la vía digital se suma a la policial y al certificado notarial (13/03/2025)',
    publisher: 'URSEC',
    url: 'https://www.gub.uy/unidad-reguladora-servicios-comunicaciones/comunicacion/noticias/nueva-opcion-disponible-para-constancia-declaracion-domicilio-real',
  },
  {
    label:
      'Inscripción de persona física para el Impuesto al Patrimonio: factura de UTE, OSE o Antel de hasta 60 días, o la constancia digital',
    publisher: 'DGI',
    url: 'https://www.gub.uy/tramites/inscripcion-persona-fisica-impuesto-patrimonio',
  },
  {
    label:
      'Hacerse cliente BROU: constancia de domicilio y factura o recibo a tu nombre donde conste el domicilio (ficha del 15/06/2026)',
    publisher: 'BROU',
    url: 'https://www.gub.uy/tramites/hacerse-cliente-brou',
  },
  {
    label:
      'Decreto 353/023: las entidades públicas no pueden pedir requisitos que no estén publicados en la ficha del trámite',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/353-2023',
  },
  {
    label: 'Código Penal, art. 239: declaración falsa ante un funcionario público',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/codigo-penal/9155-1933/239',
  },
])
