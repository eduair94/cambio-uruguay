// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { renderToString } from '@vue/server-renderer'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MOVING_REVIEW_REFERENCES } from '../../utils/movingReviewSources'
import { movingReviewsCopy } from '../../utils/movingReviewsCopy'
import type { MovingReviewsResult } from '../../utils/movingReviews'

const filename = resolve(__dirname, '../../components/moving/ProviderReviews.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
const { outputText } = ts.transpileModule(
  compileScript(descriptor, { id: 'moving-reviews-lifecycle', inlineTemplate: true }).content,
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }
)
const apps: vue.App[] = []
afterEach(() => {
  apps.splice(0).forEach(app => app.unmount())
  document.body.replaceChildren()
})

async function settle() {
  await vue.nextTick()
  await new Promise(resolve => setTimeout(resolve, 0))
  await vue.nextTick()
}

interface PendingReview {
  signal: AbortSignal
  key: string
  resolve: (result: MovingReviewsResult) => void
}

async function renderReviews() {
  const requests: PendingReview[] = []
  const fetch = vi.fn(
    (_url: string, options: { signal: AbortSignal; query: { profileKey: string } }) =>
      new Promise<MovingReviewsResult>(resolve =>
        requests.push({ signal: options.signal, key: options.query.profileKey, resolve })
      )
  )
  // Compile the shipped SFC. Only framework auto-imports, transport and the visual button and
  // panel shells are supplied by this harness; the component's lifecycle and template stay intact.
  const context = {
    ...vue,
    exports: {} as { default?: vue.Component },
    require(name: string) {
      if (name === 'vue') return vue
      if (name === '~/utils/movingReviewSources') return { MOVING_REVIEW_REFERENCES }
      if (name === '~/utils/movingReviewsCopy') return { movingReviewsCopy }
      throw new Error(`Unexpected import: ${name}`)
    },
    AbortController,
    useI18n: () => ({ locale: vue.ref('es') }),
    $fetch: fetch,
  }
  runInNewContext(outputText, context)
  const component = context.exports.default!
  function createApp() {
    const app = vue.createSSRApp({
      render: () => vue.h(component, { providerId: 'mudanzas-lugo' }),
    })
    app.component('VBtn', {
      setup:
        (_props, { slots }) =>
        () =>
          vue.h('button', slots.default?.()),
    })
    // The CollapsibleSection contract the component relies on: `v-model:open`, a header that
    // toggles it, and an eager body (rendered while closed, like the real panel).
    app.component('CollapsibleSection', {
      props: { open: Boolean, title: String },
      emits: ['update:open'],
      setup:
        (props: { open: boolean; title?: string }, { slots, emit }) =>
        () =>
          vue.h('section', { 'data-open': String(props.open) }, [
            vue.h(
              'button',
              { class: 'panel-toggle', onClick: () => emit('update:open', !props.open) },
              props.title
            ),
            vue.h('div', { class: 'panel-body' }, slots.default?.()),
          ]),
    })
    return app
  }
  const container = document.createElement('div')
  container.innerHTML = await renderToString(createApp())
  document.body.append(container)
  expect(fetch).not.toHaveBeenCalled()
  const app = createApp()
  app.mount(container)
  apps.push(app)
  await settle()
  expect(fetch).not.toHaveBeenCalled()
  const panel = {
    get open() {
      return container.querySelector('section')!.dataset.open === 'true'
    },
    async toggle() {
      container.querySelector<HTMLButtonElement>('.panel-toggle')!.click()
      await settle()
    },
  }
  return { container, panel, requests, fetch }
}

function resolveReview(request: PendingReview) {
  request.resolve({
    providerId: 'mudanzas-lugo',
    profileKey: request.key,
    platform: 'google',
    status: 'no_reviews',
    rating: null,
    count: null,
    profileUrl: 'https://www.google.com/maps',
    profileLabel: 'Synthetic test profile',
    checkedAt: null,
    attributions: [],
  })
}

describe('moving reviews hydration and request lifecycle', () => {
  it('looks up once when the panel opens and displays its response; the button refreshes it', async () => {
    const { container, panel, requests, fetch } = await renderReviews()
    await panel.toggle()
    expect(panel.open).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)
    resolveReview(requests[0])
    await settle()
    expect(container.textContent).toContain(movingReviewsCopy('es').noReviews)
    container.querySelector<HTMLButtonElement>('.review-links button')!.click()
    await settle()
    expect(fetch).toHaveBeenCalledTimes(2)
    resolveReview(requests[1])
    await settle()
    expect(container.textContent).toContain(movingReviewsCopy('es').noReviews)
  })

  it('does not look up from the refresh button while the panel is closed', async () => {
    const { container, fetch } = await renderReviews()
    container.querySelector<HTMLButtonElement>('.review-links button')!.click()
    await settle()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('keeps reopened requests abortable when an older request finishes after reopening', async () => {
    const { container, panel, requests, fetch } = await renderReviews()
    await panel.toggle()
    expect(fetch).toHaveBeenCalledTimes(1)
    await panel.toggle()
    expect(requests[0].signal.aborted).toBe(true)
    await panel.toggle()
    expect(fetch).toHaveBeenCalledTimes(2)
    resolveReview(requests[0])
    await settle()
    expect(container.textContent).not.toContain(movingReviewsCopy('es').noReviews)
    await panel.toggle()
    expect(requests[1].signal.aborted).toBe(true)
    resolveReview(requests[1])
    await settle()
    expect(container.textContent).not.toContain(movingReviewsCopy('es').noReviews)
  })
})
