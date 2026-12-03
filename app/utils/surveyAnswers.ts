/**
 * The generic half of the site's surveys: how a question is described and how an answer to it is
 * checked. The rental survey (utils/rentalFeedback.ts) and the detailed site review
 * (utils/siteReview.ts) both define their questions with these types, render them with
 * components/SurveyQuestionField.vue and validate them on the server with sanitizeSurveyAnswers:
 * one vocabulary for the page and the endpoint, so a stored answer can be counted without cleaning
 * it first.
 *
 * PURE (no Vue/Nuxt imports): the page, the server route and the tests import it as is.
 */

export interface SurveyOption {
  value: string
  label: string
}

export type SurveyQuestion =
  | {
      id: string
      kind: 'single'
      title: string
      hint?: string
      options: SurveyOption[]
      /**
       * Drawn as a drop-down instead of radios: for a long list that only locates the answer (which
       * section, which browser), so it does not take a screen of options. Needs `label`.
       */
      display?: 'select'
      /** The drop-down's own label, inside the box. */
      label?: string
    }
  | {
      id: string
      kind: 'multi'
      title: string
      hint?: string
      options: SurveyOption[]
      max?: number
    }
  | {
      id: string
      kind: 'scale'
      title: string
      hint?: string
      min: number
      max: number
      minLabel: string
      maxLabel: string
    }
  | {
      id: string
      kind: 'text'
      title: string
      hint?: string
      /** The field's own label, inside the box. */
      label: string
      maxLength: number
      /** A one-line field (an address, a URL) instead of a paragraph. */
      singleLine?: boolean
      /** The phone keyboard a one-line field asks for (`url` brings "/" and ".com"). */
      inputMode?: 'url' | 'email' | 'text'
    }

export type SurveyAnswer = string | string[] | number
export type SurveyAnswers = Record<string, SurveyAnswer>

/** One line of text: whitespace collapsed, trimmed and cut. Anything that is not a string is ''. */
export const oneLine = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''

/**
 * A paragraph: the person's line breaks survive (steps to reproduce are a list), runs of spaces and
 * of blank lines do not, and control characters are dropped. Cut AFTER normalizing, so the limit
 * counts what is kept.
 */
export const paragraph = (value: unknown, max: number): string =>
  typeof value === 'string'
    ? value
        .replace(/\r\n?/g, '\n')
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
        .replace(/[ \t\u00A0]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, max)
        .trim()
    : ''

export const oneOf = (
  value: unknown,
  options: readonly SurveyOption[] | readonly string[]
): string | null => {
  const values = options.map(option => (typeof option === 'string' ? option : option.value))
  return typeof value === 'string' && values.includes(value) ? value : null
}

export const someOf = (
  value: unknown,
  options: readonly SurveyOption[],
  max = options.length
): string[] => {
  if (!Array.isArray(value)) return []
  const allowed = new Set(options.map(option => option.value))
  return [
    ...new Set(
      value.filter((item): item is string => typeof item === 'string' && allowed.has(item))
    ),
  ].slice(0, max)
}

/** Whether a value counts as answered (the page's "N de M respondidas"). */
export function isAnswered(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'string') return value.trim().length > 0
  return value !== undefined && value !== null
}

/**
 * The answers as they may be stored: only the questions listed, only the options each one offers,
 * a scale only as an integer in its range and a text only up to its length. A question with no
 * valid answer is left out, never stored empty.
 */
export function sanitizeSurveyAnswers(
  questions: readonly SurveyQuestion[],
  input: unknown
): SurveyAnswers {
  const answers: SurveyAnswers = {}
  if (!input || typeof input !== 'object' || Array.isArray(input)) return answers
  const raw = input as Record<string, unknown>
  for (const question of questions) {
    const value = raw[question.id]
    if (question.kind === 'single') {
      const picked = oneOf(value, question.options)
      if (picked) answers[question.id] = picked
    } else if (question.kind === 'multi') {
      const picked = someOf(value, question.options, question.max)
      if (picked.length) answers[question.id] = picked
    } else if (question.kind === 'scale') {
      if (
        typeof value === 'number' &&
        Number.isInteger(value) &&
        value >= question.min &&
        value <= question.max
      )
        answers[question.id] = value
    } else {
      const written = question.singleLine
        ? oneLine(value, question.maxLength).trim()
        : paragraph(value, question.maxLength)
      if (written) answers[question.id] = written
    }
  }
  return answers
}

export const surveyOptionLabel = (options: readonly SurveyOption[], value: string): string =>
  options.find(option => option.value === value)?.label ?? value
