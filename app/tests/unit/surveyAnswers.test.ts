import { describe, expect, it } from 'vitest'
import {
  isAnswered,
  oneLine,
  paragraph,
  sanitizeSurveyAnswers,
  type SurveyQuestion,
} from '../../utils/surveyAnswers'
import { SURVEY_QUESTIONS, sanitizeRentalFeedback } from '../../utils/rentalFeedback'

const QUESTIONS: SurveyQuestion[] = [
  {
    id: 'uno',
    kind: 'single',
    title: 'Uno',
    options: [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ],
  },
  {
    id: 'varios',
    kind: 'multi',
    title: 'Varios',
    max: 2,
    options: [
      { value: 'x', label: 'X' },
      { value: 'y', label: 'Y' },
      { value: 'z', label: 'Z' },
    ],
  },
  { id: 'nota', kind: 'scale', title: 'Nota', min: 1, max: 5, minLabel: '1', maxLabel: '5' },
  { id: 'texto', kind: 'text', title: 'Texto', label: 'Texto', maxLength: 20 },
  { id: 'linea', kind: 'text', title: 'Línea', label: 'Línea', maxLength: 10, singleLine: true },
]

describe('sanitizeSurveyAnswers', () => {
  it('keeps only listed questions and options', () => {
    expect(
      sanitizeSurveyAnswers(QUESTIONS, {
        uno: 'c',
        varios: ['x', 'x', 'q', 'z', 'y'],
        nota: 3,
        otra: 'no listada',
      })
    ).toEqual({ varios: ['x', 'z'], nota: 3 })
  })

  it('refuses a scale outside its range or not an integer', () => {
    for (const nota of [0, 6, 2.5, '3', null])
      expect(sanitizeSurveyAnswers(QUESTIONS, { nota })).toEqual({})
  })

  it('bounds texts and keeps the line breaks of a paragraph', () => {
    const out = sanitizeSurveyAnswers(QUESTIONS, {
      texto: '  1. Abrí\r\n\r\n\r\n2.   Toqué  \n3. Nada más que decir ',
      linea: 'una\nlínea   larga de verdad',
    })
    expect(out.texto).toBe('1. Abrí\n\n2. Toqué\n3.')
    expect(out.linea).toBe('una línea')
  })

  it('leaves out empty and non-string texts', () => {
    expect(sanitizeSurveyAnswers(QUESTIONS, { texto: '   \n ', linea: 42 })).toEqual({})
  })

  it('ignores anything that is not an object', () => {
    for (const input of [null, undefined, 'x', ['a'], 3])
      expect(sanitizeSurveyAnswers(QUESTIONS, input)).toEqual({})
  })
})

describe('text helpers', () => {
  it('oneLine collapses whitespace and cuts', () => {
    expect(oneLine('  a \n b\t c  ', 4)).toBe('a b ')
    expect(oneLine(7, 10)).toBe('')
  })

  it('paragraph drops control characters and non-breaking spaces runs', () => {
    expect(paragraph('a\u0007b\u00A0\u00A0 c', 50)).toBe('ab c')
  })

  it('isAnswered', () => {
    expect(isAnswered(undefined)).toBe(false)
    expect(isAnswered(null)).toBe(false)
    expect(isAnswered('')).toBe(false)
    expect(isAnswered('  ')).toBe(false)
    expect(isAnswered([])).toBe(false)
    expect(isAnswered(0)).toBe(true)
    expect(isAnswered('si')).toBe(true)
    expect(isAnswered(['x'])).toBe(true)
  })
})

describe('the rental survey keeps answering exactly as before the extraction', () => {
  // The rule the rental survey always had, written out: the shared sanitizer must give the same.
  function legacy(raw: Record<string, unknown>) {
    const answers: Record<string, unknown> = {}
    for (const question of SURVEY_QUESTIONS) {
      const value = raw[question.id]
      if (question.kind === 'single') {
        if (typeof value === 'string' && question.options.some(o => o.value === value))
          answers[question.id] = value
      } else if (question.kind === 'multi') {
        const picked = Array.isArray(value)
          ? [
              ...new Set(
                value.filter(
                  (v): v is string =>
                    typeof v === 'string' && question.options.some(o => o.value === v)
                )
              ),
            ].slice(0, question.max ?? question.options.length)
          : []
        if (picked.length) answers[question.id] = picked
      } else if (question.kind === 'scale') {
        if (
          typeof value === 'number' &&
          Number.isInteger(value) &&
          value >= question.min &&
          value <= question.max
        )
          answers[question.id] = value
      }
    }
    return answers
  }

  const samples: Record<string, unknown>[] = [
    {},
    { uso: 'vivir', estado: 'buscando', recomienda: 9 },
    { uso: 'nada', recomienda: 11, importa: ['barrio', 'fotos', 'vigente', 'garantia'] },
    { mejorar: ['simple', 'cuenta', 'simple', 'otro', 'inventado'], recomienda: 0 },
    { recomienda: '7', importa: 'barrio', estado: ['buscando'] },
  ]

  it.each(samples)('%j', answers => {
    const result = sanitizeRentalFeedback({ kind: 'survey', answers, comment: 'x' })
    expect('record' in result && result.record.answers).toEqual(legacy(answers))
  })

  it('does not read answers outside a survey', () => {
    const result = sanitizeRentalFeedback({ kind: 'box', answers: { uso: 'vivir' }, comment: 'x' })
    expect('record' in result && result.record.answers).toEqual({})
  })
})
