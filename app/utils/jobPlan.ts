// «Tu plan», the tool of /conseguir-trabajo-uruguay: from a few answers to what to do today, this week
// and this month, in order. PURE module: no Vue or Nuxt, relative imports only.
//
// Three rules. Every step is something the reader can do alone and finishes with a link that takes them
// there. What does not apply is left out instead of explained. And nobody is told how long it will take:
// that is not known, and the people who asked for this page had already been promised it.

import type { Term } from './countedOptions'

export const PLAN_WHEN = [
  { id: 'semana', label: 'Esta semana' },
  { id: 'mes', label: 'Este mes' },
  { id: 'sin-apuro', label: 'Puedo esperar' },
] as const satisfies readonly Term[]
export type PlanWhen = (typeof PLAN_WHEN)[number]['id']

export const PLAN_ZONES = [
  { id: 'montevideo', label: 'Montevideo' },
  { id: 'canelones', label: 'Canelones' },
  { id: 'maldonado', label: 'Maldonado' },
  { id: 'interior', label: 'Otro departamento' },
] as const satisfies readonly Term[]
export type PlanZone = (typeof PLAN_ZONES)[number]['id']

export const PLAN_AGES = [
  { id: 'menor', label: '15 a 17' },
  { id: 'joven', label: '18 a 29' },
  { id: 'adulto', label: '30 a 44' },
  { id: 'mayor', label: '45 o más' },
] as const satisfies readonly Term[]
export type PlanAge = (typeof PLAN_AGES)[number]['id']

/** What changes the plan. Any number of them, or none. */
export const PLAN_FACTS = [
  { id: 'techo', label: 'Me puedo quedar sin casa' },
  { id: 'primer-empleo', label: 'Nunca trabajé en regla' },
  { id: 'despido', label: 'Me quedé sin trabajo hace poco' },
  { id: 'medio-horario', label: 'Sólo medio horario' },
  { id: 'moto', label: 'Tengo moto o libreta' },
  { id: 'discapacidad', label: 'Tengo una discapacidad' },
  { id: 'extranjero', label: 'No tengo cédula uruguaya' },
] as const satisfies readonly Term[]
export type PlanFact = (typeof PLAN_FACTS)[number]['id']

export interface PlanAnswers {
  when: PlanWhen
  zone: PlanZone
  age: PlanAge
  facts: PlanFact[]
}
export const DEFAULT_ANSWERS: Readonly<PlanAnswers> = {
  when: 'mes',
  zone: 'montevideo',
  age: 'joven',
  facts: [],
}

export type PlanMoment = 'hoy' | 'semana' | 'mes'
export const PLAN_MOMENTS: readonly { id: PlanMoment; title: string }[] = [
  { id: 'hoy', title: 'Hoy' },
  { id: 'semana', title: 'Esta semana' },
  { id: 'mes', title: 'De acá a un mes' },
]

export interface PlanStep {
  id: string
  title: string
  text: string
  /** A page of the site, or an anchor of this one. */
  to: string
  action: string
}
interface PlanRule extends PlanStep {
  moment: PlanMoment
  /** Only when it applies; without it, always. */
  when?: (answers: PlanAnswers) => boolean
}

const has = (fact: PlanFact) => (answers: PlanAnswers) => answers.facts.includes(fact)
const not = (fact: PlanFact) => (answers: PlanAnswers) => !answers.facts.includes(fact)
const urgent = (answers: PlanAnswers) => answers.when === 'semana'

/** The employers' page already filtered by the reader's zone. */
const employersIn = (zone: PlanZone, extra = ''): string =>
  `/donde-dejar-el-curriculum-uruguay?zona=${zone}${extra}#empresas`

const rules = (answers: PlanAnswers): PlanRule[] => [
  {
    id: 'techo',
    moment: 'hoy',
    when: has('techo'),
    title: 'Asegurá dónde dormir, antes de buscar trabajo',
    text: 'Hay un teléfono gratis que atiende las 24 horas, y trámites que conviene empezar mientras todavía tenés techo.',
    to: '/ayuda-si-te-quedas-sin-techo-uruguay',
    action: 'A quién llamar',
  },
  {
    id: 'contactos',
    moment: 'hoy',
    title: 'Avisale a veinte personas, una por una',
    text: 'Así llegaron a su primer trabajo casi 7 de cada 10 jóvenes. Un estado de WhatsApp se pasa por alto; un mensaje con el puesto y el barrio se contesta.',
    to: '#contactos',
    action: 'Copiar el mensaje',
  },
  {
    id: 'curriculum',
    moment: 'hoy',
    title: 'Hacé un currículum de una página',
    text: answers.facts.includes('primer-empleo')
      ? 'Sin empleos también se llena: changas, cuidados, ayudar en un negocio. El armador te propone las palabras.'
      : 'Uno por tipo de puesto, con lo más parecido arriba. Se baja en PDF y no pide cuenta.',
    to: '/hacer-curriculum-uruguay',
    action: 'Armarlo',
  },
  {
    id: 'changas',
    moment: 'hoy',
    when: answers => urgent(answers) && answers.age !== 'menor',
    title: 'Para plata esta semana, ofrecé algo concreto a diez vecinos',
    text: '«Corto el pasto por tanto» o «te limpio los vidrios el sábado» recibe más respuestas que «hago changas». Poné el precio y el día.',
    to: '#contactos',
    action: 'Ver el mensaje para vecinos',
  },
  {
    id: 'paro',
    moment: 'hoy',
    when: has('despido'),
    title: 'Fijate si te toca el seguro de paro',
    text: 'Hay un plazo para pedirlo desde que dejaste de trabajar. Si estabas en regla, empezá por acá.',
    to: '/seguro-de-paro-uruguay',
    action: 'Ver si me corresponde',
  },
  {
    id: 'empresas',
    moment: 'semana',
    when: answers => answers.age !== 'menor',
    title: 'Cargá diez formularios de empresas de tu zona',
    text: 'Las cadenas no contratan en el local: leen lo que entra por su web. Con todo a mano, cada uno lleva cinco minutos.',
    to: employersIn(answers.zone),
    action: 'Ver las empresas',
  },
  {
    id: 'menor',
    moment: 'semana',
    when: answers => answers.age === 'menor',
    title: 'Sacá el carné de trabajo del INAU',
    text: 'Desde los 15 se puede trabajar en regla con ese carné, que es gratis, hasta 6 horas por día. Sin él no te pueden tomar.',
    to: '/trabajo-para-menores-de-edad-uruguay',
    action: 'Cómo se saca',
  },
  {
    id: 'reparto',
    moment: 'semana',
    when: answers => has('moto')(answers) && answers.age !== 'menor',
    title: 'Mirá reparto y ómnibus: ahí la libreta suma',
    text: 'Muchos avisos de reparto la piden, así que ahí compite menos gente.',
    to: employersIn(answers.zone, '&rubro=logistica,transporte'),
    action: 'Ver reparto y ómnibus',
  },
  {
    id: 'verano',
    moment: 'semana',
    when: answers => answers.zone === 'maldonado' && answers.age !== 'menor',
    title: 'Preguntá en hoteles y locales de temporada',
    text: 'En los locales chicos suele atender quien decide: además del formulario, llamá y pasá en persona.',
    to: employersIn('maldonado', '&rubro=hoteles,comida,supermercados'),
    action: 'Ver temporada',
  },
  {
    id: 'salud',
    moment: 'semana',
    when: answers => answers.age !== 'menor',
    title: 'Pedí hora para el carné de salud',
    text: 'Te lo van a pedir casi en cualquier lado, y tenerlo vigente te permite empezar enseguida.',
    to: '/carne-de-salud-uruguay',
    action: 'Dónde y cuánto sale',
  },
  {
    id: 'alimentos',
    moment: 'semana',
    when: answers => urgent(answers) && answers.age !== 'menor',
    title: 'Sumá el carné de manipulación de alimentos',
    text: 'Abre cocina, panadería, supermercado y barra. En Montevideo es gratis y se hace por internet.',
    to: '/carne-de-manipulacion-de-alimentos-uruguay',
    action: 'Cómo se hace',
  },
  {
    id: 'cedula',
    moment: 'semana',
    when: has('extranjero'),
    title: 'Empezá el trámite de residencia',
    text: 'Con el trámite iniciado y el documento provisorio que te dan, te pueden contratar en regla.',
    to: '/mudarme-a-uruguay-residencia',
    action: 'Ver los pasos',
  },
  {
    id: 'medio-horario',
    moment: 'semana',
    when: answers => has('medio-horario')(answers) && answers.age !== 'menor',
    title: 'Buscá donde ya existe el medio horario',
    text: 'Supermercados, farmacias y atención telefónica tienen turnos de 4 a 6 horas. Decilo en la primera línea del currículum.',
    to: employersIn(answers.zone, '&rubro=supermercados,farmacias,call-center'),
    action: 'Ver esos rubros',
  },
  {
    id: 'llamados',
    moment: 'mes',
    when: answers => answers.age !== 'menor',
    title: 'Anotate a los llamados públicos que puedas',
    text: answers.facts.includes('discapacidad')
      ? 'Tardan, pero varios tienen cupo para personas con discapacidad. Una vez cargado tu perfil, cada uno lleva minutos.'
      : 'Tardan meses, así que se hacen en paralelo. Algunos piden sólo primaria o ciclo básico.',
    to: '/llamados-publicos-uruguay',
    action: 'Ver los abiertos',
  },
  {
    id: 'programas',
    moment: 'mes',
    title: 'Mirá qué programa o curso te toca',
    text: 'Hay cursos gratis, gente que te ayuda en persona y un subsidio nuevo para la empresa que toma a menores de 30, mayores de 45 y otros grupos.',
    to: '/programas-de-empleo-uruguay',
    action: 'Ver los programas',
  },
  {
    id: 'insistir',
    moment: 'mes',
    title: 'A los diez días, insistí una sola vez',
    text: 'Anotá dónde mandaste y cuándo. Si no hubo respuesta, un mensaje corto; si tampoco, seguí con otro.',
    to: '#tu-busqueda',
    action: 'Anotar dónde mandé',
  },
  {
    id: 'cobrar',
    moment: 'mes',
    when: not('techo'),
    title: 'Antes de decir que sí, mirá cuánto te tienen que pagar',
    text: 'El mínimo de tu puesto suele ser más alto que el salario mínimo nacional, y desde el primer día va en planilla.',
    to: '/cuanto-me-tienen-que-pagar-uruguay',
    action: 'Ver mi mínimo',
  },
]

export interface PlanGroup {
  id: PlanMoment
  title: string
  steps: PlanStep[]
}

export function buildPlan(answers: PlanAnswers): PlanGroup[] {
  const applying = rules(answers).filter(rule => !rule.when || rule.when(answers))
  return PLAN_MOMENTS.map(({ id, title }) => ({
    id,
    title,
    steps: applying
      .filter(rule => rule.moment === id)
      .map(({ id: step, title: name, text, to, action }) => ({
        id: step,
        title: name,
        text,
        to,
        action,
      })),
  })).filter(group => group.steps.length)
}
