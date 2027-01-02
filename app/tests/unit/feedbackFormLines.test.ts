// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as vue from 'vue'
import { PUBLISH_APP_LINES, PUBLISH_APP_PROMPT } from '../../utils/publishApp'
import * as siteFeedback from '../../utils/siteFeedback'
import { siteFeedbackMessages } from '../../utils/siteFeedbackMessages'
import { compileComponent, evaluateComponent, registerStubs } from './helpers/sfc'

const source = compileComponent('components/feedback/FeedbackForm.vue', 'feedback-form')
let app: vue.App | null = null

/** A Vuetify text box reduced to what the form gives it and gets back. */
const field = (tag: 'input' | 'textarea') => ({
  props: ['modelValue', 'label', 'errorMessages', 'maxlength'],
  emits: ['update:modelValue'],
  setup:
    (
      props: { modelValue?: string; label: string; errorMessages?: string[]; maxlength?: number },
      { emit, attrs }: vue.SetupContext
    ) =>
    () =>
      vue.h('label', [
        vue.h(tag, {
          name: attrs['data-testid'],
          value: props.modelValue ?? '',
          maxlength: props.maxlength,
          onInput: (event: Event) =>
            emit('update:modelValue', (event.target as HTMLInputElement).value),
        }),
        vue.h('em', props.errorMessages?.join(' ')),
      ]),
})
const slot =
  (tag: string) =>
  (_: unknown, { slots }: vue.SetupContext) =>
    vue.h(tag, slots.default?.())

async function mount(props: Record<string, unknown>) {
  const submit = vi.fn(async (_payload: { message?: string }) => {})
  const form = evaluateComponent(
    source,
    {
      useI18n: () => ({ t: (key: string) => key }),
      useLocalePath: () => (to: string) => to,
      useRoute: () => ({ path: '/publicar-app-uruguaya' }),
      useTrack: () => vi.fn(),
      useAccountEmail: vi.fn(),
      useSiteFeedback: () => ({ submit, remember: () => siteFeedback.EMPTY_MEMORY }),
    },
    {
      '~/utils/siteFeedback': siteFeedback,
      '~/utils/siteFeedbackMessages': { siteFeedbackMessages },
    }
  )
  const root = document.createElement('div')
  app = vue.createApp(form, { embedded: true, lockKind: true, ...props })
  registerStubs(app)
  app.component('VTextField', field('input'))
  app.component('VTextarea', field('textarea'))
  app.component('VBtn', slot('button'))
  app.component('VAlert', slot('div'))
  app.mount(root)
  const box = (name: string) => root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  return {
    root,
    submit,
    box,
    error: (name: string) => box(name).parentElement!.querySelector('em')!.textContent,
    type: (name: string, text: string) => {
      box(name).value = text
      box(name).dispatchEvent(new Event('input'))
    },
    send: async () => {
      root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
      await new Promise(resolve => setTimeout(resolve))
    },
  }
}

afterEach(() => {
  app?.unmount()
  app = null
})

describe('FeedbackForm with lines', () => {
  const props = { lines: PUBLISH_APP_LINES, prompt: PUBLISH_APP_PROMPT }

  it('points at one field at a time and sends nothing until all are right', async () => {
    const form = await mount(props)
    await form.send()
    expect(form.error('feedback-line-name')).toBe('Decinos cómo se llama.')
    expect(form.error('feedback-line-link')).toBe('')

    form.type('feedback-line-name', 'Ómnibus Ya')
    form.type('feedback-line-link', 'no tengo')
    await form.send()
    expect(form.error('feedback-line-name')).toBe('')
    expect(form.error('feedback-line-link')).toContain('Revisá el enlace')

    form.type('feedback-line-link', 'omnibusya.uy')
    await form.send()
    expect(form.error('feedback-message')).toBe('form.errors.message')
    expect(form.submit).not.toHaveBeenCalled()
  })

  it('sends the lines on top of the text and starts empty the next time', async () => {
    const form = await mount(props)
    form.type('feedback-line-name', 'Ómnibus Ya')
    form.type('feedback-line-link', 'omnibusya.uy')
    form.type('feedback-message', 'Avisa cuando viene.')
    await form.send()
    expect(form.submit).toHaveBeenCalledOnce()
    expect(form.submit.mock.calls[0]![0].message).toBe(
      'Nombre de la app, web o juego: Ómnibus Ya\n' +
        'Enlace a su web o a su tienda: https://omnibusya.uy/\n\nAvisa cuando viene.'
    )
    expect(form.root.textContent).toContain('form.sentTitle')

    form.root.querySelector('button')!.click()
    await vue.nextTick()
    expect(form.box('feedback-line-name').value).toBe('')
  })
})

it('FeedbackForm without lines asks and sends only the text', async () => {
  const form = await mount({})
  expect(form.root.querySelector('[name^="feedback-line"]')).toBeNull()
  expect(form.box('feedback-message').getAttribute('maxlength')).toBe('2000')
  form.type('feedback-message', ' Falta un filtro ')
  await form.send()
  expect(form.submit.mock.calls[0]![0].message).toBe('Falta un filtro')
})
