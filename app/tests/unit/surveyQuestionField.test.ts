// @vitest-environment jsdom
// components/SurveyQuestionField.vue, mounted with real Vuetify: the one question renderer of the
// rental survey and of /opinion-detallada. Each kind draws its control inside a fieldset whose
// legend is the question, and v-model carries the answer the server validates.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import * as vue from 'vue'
import ts from 'typescript'
import { afterEach, describe, expect, it } from 'vitest'
import type { SurveyAnswer, SurveyQuestion } from '../../utils/surveyAnswers'
import { SURVEY_QUESTIONS } from '../../utils/rentalFeedback'
import { SITE_REVIEW_QUESTIONS } from '../../utils/siteReview'

const require = createRequire(import.meta.url)
const { createVuetify, components } = require('vuetify/dist/vuetify.js')

const filename = resolve(__dirname, '../../components/SurveyQuestionField.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
const script = compileScript(descriptor, { id: 'survey-question', inlineTemplate: true }).content
const { outputText } = ts.transpileModule(script, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})
const context: Record<string, unknown> = {
  ...vue,
  exports: {} as any,
  require: (name: string) => {
    if (name === 'vue')
      return { ...vue, resolveComponent: (n: string) => components[n] ?? vue.resolveComponent(n) }
    throw new Error(`Unexpected import: ${name}`)
  },
  Array,
  String,
  Object,
}
runInNewContext(outputText, context)
const Field = (context.exports as any).default

function stubBrowser() {
  const g = globalThis as any
  g.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.matchMedia ??= (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  })) as any
}

function mount(question: SurveyQuestion, initial?: SurveyAnswer) {
  stubBrowser()
  const value = vue.ref<SurveyAnswer | undefined>(initial)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = vue.createApp({
    render: () =>
      vue.h(components.VApp, null, () =>
        vue.h(Field, {
          question,
          modelValue: value.value,
          'onUpdate:modelValue': (next: SurveyAnswer | undefined) => (value.value = next),
        })
      ),
  })
  app.use(createVuetify())
  app.mount(host)
  return { host, value }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('SurveyQuestionField', () => {
  it('draws a single choice as radios under the question', async () => {
    const question = SURVEY_QUESTIONS.find(q => q.kind === 'single')!
    const { host, value } = mount(question)
    expect(host.querySelector('fieldset legend')!.textContent).toContain(question.title)
    const radios = host.querySelectorAll<HTMLInputElement>('input[type="radio"]')
    expect(radios).toHaveLength(question.kind === 'single' ? question.options.length : 0)
    radios[1]!.click()
    await vue.nextTick()
    expect(value.value).toBe(question.kind === 'single' ? question.options[1]!.value : null)
  })

  it('caps a multiple choice at its maximum', async () => {
    const question = SURVEY_QUESTIONS.find(q => q.kind === 'multi' && q.max)!
    if (question.kind !== 'multi') throw new Error('multi')
    const picked = question.options.slice(0, question.max).map(option => option.value)
    const { host } = mount(question, picked)
    expect(host.querySelector('.survey-question__hint')!.textContent).toBe(question.hint)
    const boxes = [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')]
    expect(boxes.filter(box => box.checked)).toHaveLength(question.max!)
    expect(boxes.filter(box => box.disabled)).toHaveLength(question.options.length - question.max!)
  })

  it('adds and removes options of a multiple choice', async () => {
    const question = SURVEY_QUESTIONS.find(q => q.kind === 'multi' && !q.max)!
    const { host, value } = mount(question)
    const boxes = host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
    boxes[0]!.click()
    await vue.nextTick()
    boxes[2]!.click()
    await vue.nextTick()
    expect(value.value).toHaveLength(2)
    boxes[0]!.click()
    await vue.nextTick()
    expect(value.value).toHaveLength(1)
  })

  it('draws a scale with its numbers and both ends named', () => {
    const question = SURVEY_QUESTIONS.find(q => q.kind === 'scale')!
    if (question.kind !== 'scale') throw new Error('scale')
    const { host } = mount(question)
    expect(host.querySelectorAll('input[type="radio"]')).toHaveLength(
      question.max - question.min + 1
    )
    expect(host.querySelector('.survey-question__scale-ends')!.textContent).toBe(
      `${question.minLabel}${question.maxLabel}`
    )
    // The ends are named for a screen reader too (the words above are aria-hidden).
    const radios = [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(radios[0]!.getAttribute('aria-label')).toBe(`${question.min}, ${question.minLabel}`)
    expect(radios.at(-1)!.getAttribute('aria-label')).toBe(`${question.max}, ${question.maxLabel}`)
    expect(radios[1]!.hasAttribute('aria-label')).toBe(false)
  })

  it('draws a single choice marked as a drop-down with a select, not radios', () => {
    const question = SITE_REVIEW_QUESTIONS.find(q => q.kind === 'single' && q.display === 'select')!
    if (question.kind !== 'single') throw new Error('single')
    const { host } = mount(question, question.options[0]!.value)
    expect(host.querySelector('fieldset legend')!.textContent).toContain(question.title)
    expect(host.querySelector('.v-select')).not.toBeNull()
    expect(host.querySelectorAll('input[type="radio"]')).toHaveLength(0)
    expect(host.querySelector('.v-select label')!.textContent).toContain(question.label)
    expect(host.querySelector('.v-select__selection')!.textContent).toContain(
      question.options[0]!.label
    )
  })

  it('draws a text question as a bounded box, one line or a paragraph', async () => {
    const paragraph = mount({
      id: 'falto',
      kind: 'text',
      title: '¿Qué faltó?',
      label: 'Lo que faltó',
      maxLength: 1000,
    })
    const area = paragraph.host.querySelector('textarea')!
    expect(area.maxLength).toBe(1000)
    area.value = 'Un filtro de precio'
    area.dispatchEvent(new Event('input', { bubbles: true }))
    await vue.nextTick()
    expect(paragraph.value.value).toBe('Un filtro de precio')

    const line = mount({
      id: 'url',
      kind: 'text',
      title: '¿Qué página?',
      label: 'Dirección',
      maxLength: 300,
      singleLine: true,
      inputMode: 'url',
    })
    expect(line.host.querySelector('textarea')).toBeNull()
    expect(line.host.querySelector<HTMLInputElement>('input')!.maxLength).toBe(300)
    expect(line.host.querySelector<HTMLInputElement>('input')!.getAttribute('inputmode')).toBe(
      'url'
    )
  })
})
