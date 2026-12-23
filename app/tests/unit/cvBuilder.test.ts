import { describe, expect, it } from 'vitest'
import {
  EXPERIENCE_KINDS,
  cvFileName,
  cvIssues,
  cvParagraphs,
  cvSheet,
  cvText,
  emptyCv,
  isCvEmpty,
  newJob,
  sanitizeCv,
  toggleTask,
  type CvData,
} from '../../utils/cvBuilder'

const care = EXPERIENCE_KINDS.find(kind => kind.id === 'familiar')!
const filled = (over: Partial<CvData> = {}): CvData => ({
  ...emptyCv(),
  name: 'Ana Pérez',
  phone: '099 123 456',
  place: 'La Teja, Montevideo',
  target: 'Cuidado de personas',
  availability: ['De mañana', 'Medio horario'],
  start: 'Puedo empezar ya',
  jobs: [{ ...newJob(care, 'a'), when: '2022 a 2025', tasks: care.tasks.slice(0, 2).join('\n') }],
  ...over,
})
const issues = (cv: CvData) => cvIssues(cv).map(note => note.id)

describe('cvBuilder', () => {
  it('starts empty and says what is missing', () => {
    expect(isCvEmpty(emptyCv())).toBe(true)
    expect(issues(emptyCv())).toEqual(['nombre', 'telefono', 'puesto', 'experiencia'])
  })

  it('has nothing to say about a complete one', () => {
    expect(isCvEmpty(filled())).toBe(false)
    expect(issues(filled())).toEqual([])
  })

  it('notices a short phone, a broken address, a job without tasks and a second page', () => {
    expect(issues(filled({ phone: '099 12', email: 'ana@' }))).toEqual(['telefono-corto', 'correo'])
    expect(issues(filled({ jobs: [newJob(care, 'a')] }))).toEqual(['tareas'])
    const long = Array.from({ length: 12 }, (_, index) => ({
      ...newJob(care, String(index)),
      tasks: care.tasks.join('\n'),
    }))
    expect(issues(filled({ jobs: long }))).toEqual(['largo'])
  })

  it('opens with facts and leaves out what nobody filled in', () => {
    const sheet = cvSheet(filled())
    expect(sheet.opening).toBe(
      'Busco trabajo en cuidado de personas. Disponibilidad: de mañana y medio horario. Puedo empezar ya.'
    )
    expect(sheet.contact).toBe('099 123 456 · La Teja, Montevideo')
    expect(sheet.sections.map(section => section.title)).toEqual(['Experiencia'])
  })

  it('gives the text and the PDF the same content', () => {
    const sheet = cvSheet(filled())
    const text = cvText(sheet)
    for (const paragraph of cvParagraphs(sheet)) expect(text).toContain(paragraph.text)
  })

  it('adds and takes out a suggested task without touching what was written', () => {
    const job = { ...newJob(care, 'a'), tasks: 'Lo que yo hacía' }
    const added = toggleTask(job, care.tasks[0]!)
    expect(added).toBe(`Lo que yo hacía\n${care.tasks[0]}`)
    expect(toggleTask({ ...job, tasks: added }, care.tasks[0]!)).toBe('Lo que yo hacía')
  })

  it('names the file after the person, without signs a system refuses', () => {
    expect(cvFileName(filled({ target: 'Caja/ventas' }))).toBe('Ana Pérez - caja ventas.pdf')
    expect(cvFileName(emptyCv())).toBe('Currículum.pdf')
  })

  it('survives anything the browser had stored', () => {
    for (const raw of [null, 'x', [], { jobs: 'x', papers: [1], availability: { a: 1 } }])
      expect(isCvEmpty(sanitizeCv(raw))).toBe(true)
    expect(sanitizeCv(JSON.parse(JSON.stringify(filled())))).toEqual(filled())
  })
})
