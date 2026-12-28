// Te chocaron: quién paga el arreglo del auto según el seguro del otro, y los pasos para cobrarlo.
// La usa `/seguro-obligatorio-de-auto-uruguay`. Normas leídas en impo.com.uy y trámite leído en
// bse.com.uy el 2026-12-28. Módulo puro, sin Vue.

const BSE_GUIDE = 'https://www.bse.com.uy/portal-comercial/siniestros/siniestro-vehiculos'
const BSE_CLAIM = 'https://serviciospublicos.bse.com.uy/trazadenuncias/reclamante-no-asegurado'
const LEY_SEGUROS = 'https://www.impo.com.uy/bases/leyes/19678-2018'
const CODIGO_CIVIL = 'https://www.impo.com.uy/bases/codigo-civil/16603-1994'
const CGP = 'https://www.impo.com.uy/bases/codigo-general-proceso/15982-1988'

export interface ChoquePayer {
  readonly id: string
  readonly insurance: string
  readonly payer: string
  readonly how: string
  readonly article: string
  readonly url: string
}

export const CHOQUE_PAYERS: readonly ChoquePayer[] = Object.freeze([
  {
    id: 'solo-soa',
    insurance: 'Sólo SOA',
    payer: 'El conductor culpable, de su bolsillo',
    how: 'Le reclamás a él. Su aseguradora sólo paga lesiones.',
    article: 'Código Civil, art. 1319',
    url: `${CODIGO_CIVIL}/1319`,
  },
  {
    id: 'terceros',
    insurance: 'Contra terceros o total',
    payer: 'Su aseguradora, hasta el límite de la póliza',
    how: 'Presentás un reclamo en esa aseguradora, aunque no seas su cliente.',
    article: 'Ley 19.678, art. 74',
    url: `${LEY_SEGUROS}/74`,
  },
  {
    id: 'ninguno',
    insurance: 'Ninguno',
    payer: 'El conductor culpable, de su bolsillo',
    how: 'Igual que con el SOA. Tus lesiones sí se indemnizan.',
    article: 'Ley 18.412, art. 19',
    url: 'https://www.impo.com.uy/bases/leyes/18412-2008/19',
  },
  {
    id: 'auto-ajeno',
    insurance: 'El auto no era suyo',
    payer: 'También puede responder quien lo tiene a su cuidado, o la empresa si trabajaba',
    how: 'Reclamales a los dos. Se liberan si prueban que hicieron todo lo debido para evitarlo.',
    article: 'Código Civil, art. 1324',
    url: `${CODIGO_CIVIL}/1324`,
  },
])

export interface ChoqueStep {
  readonly title: string
  readonly text: string
  readonly link?: { readonly label: string; readonly url: string }
}

export const CHOQUE_STEPS: readonly ChoqueStep[] = Object.freeze([
  {
    title: 'En el lugar, juntá datos y fotos',
    text: 'Nombre, cédula, domicilio, teléfono, matrícula y aseguradora del otro. Anotá también los datos de los testigos: tus acompañantes no cuentan para el BSE.',
    link: { label: 'Qué hacer según el BSE', url: BSE_GUIDE },
  },
  {
    title: 'Pedí las cámaras esa misma semana',
    text: 'Las grabaciones de la Intendencia de Montevideo se guardan 7 días, según el BSE. Las del Ministerio del Interior, 30 días, y sólo se entregan por orden fiscal o judicial.',
    link: { label: 'Dónde pedir las grabaciones', url: BSE_GUIDE },
  },
  {
    title: 'Averiguá qué cobertura tiene el otro',
    text: 'Preguntale la aseguradora y el plan. Si vos tenés cobertura por los daños de tu auto, avisá a tu aseguradora enseguida: el BSE pide presentar ese reclamo dentro de los 15 días corridos.',
  },
  {
    title: 'Si el otro tiene seguro contra terceros, reclamá ahí',
    text: 'En el BSE el trámite es en línea. Pide cédula, libreta, título (en autos), fotos, cuenta bancaria en pesos y un presupuesto separado en chapa, mecánica, pintura y repuestos. Si tenés seguro en otra empresa, sumá la denuncia y la carta de cobertura.',
    link: { label: 'Reclamo de no asegurados en el BSE', url: BSE_CLAIM },
  },
  {
    title: 'Si sólo tiene SOA o no te paga, citalo a conciliación',
    text: 'Se pide por escrito en el Juzgado de Paz, o de Conciliación, del domicilio del otro. Si no va, queda una presunción en su contra para el juicio. Se saltea si no sabés dónde vive, o si vive en otro departamento que el del juzgado del juicio.',
    link: { label: 'CGP, arts. 293 y 295', url: `${CGP}/293` },
  },
  {
    title: 'Si no hay acuerdo, queda el juicio',
    text: 'La demanda es contra el responsable. El derecho a reclamarle prescribe a los cuatro años del choque.',
    link: { label: 'Código Civil, art. 1332', url: `${CODIGO_CIVIL}/1332` },
  },
])

export const CHOQUE_MYTHS: readonly string[] = Object.freeze([
  '**«El SOA del otro me paga el auto.»** No: cubre lesiones y muerte (Ley 18.412, art. 2).',
  '**«Le hago juicio a su aseguradora.»** Por el arreglo del auto, no: la ley no admite esa demanda directa (Ley 19.678, art. 75). Demandás al responsable. Por lesiones cubiertas por el SOA, sí (Ley 18.412, art. 13).',
  '**«Tengo dos años.»** Ese plazo es para reclamarle a la aseguradora por el SOA. Contra el responsable son cuatro.',
  '**«Si me paga mi seguro, no puedo reclamar más.»** Tu aseguradora se queda con tu derecho sólo hasta el monto que te pagó (Ley 19.678, art. 42).',
])

export const CHOQUE_SOURCES: readonly { readonly label: string; readonly url: string }[] =
  Object.freeze([
    { label: 'Ley 19.678, arts. 42, 74 y 75 — Contrato de seguro', url: LEY_SEGUROS },
    { label: 'Código Civil, art. 1319 — Obligación de reparar', url: `${CODIGO_CIVIL}/1319` },
    { label: 'Código Civil, art. 1324 — Hecho de dependientes', url: `${CODIGO_CIVIL}/1324` },
    { label: 'Código Civil, art. 1332 — Prescripción', url: `${CODIGO_CIVIL}/1332` },
    { label: 'CGP, art. 37 — Asistencia letrada', url: `${CGP}/37` },
    { label: 'CGP, art. 293 — Conciliación previa', url: `${CGP}/293` },
    { label: 'CGP, art. 295 — Audiencia de conciliación', url: `${CGP}/295` },
    { label: 'BSE — Siniestro de vehículos', url: BSE_GUIDE },
  ])
