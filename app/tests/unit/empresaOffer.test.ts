// @vitest-environment jsdom
import { computed, createApp, h, nextTick, ref, type App } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAdFreeOffer } from '../../composables/useAdFreeOffer'
import * as adFree from '../../utils/adFree'
import * as funnel from '../../utils/adFreeFunnel'
import * as apiKeys from '../../utils/apiKeys'
import * as monitor from '../../utils/competitorMonitor'
import { compileComponent, evaluateComponent, registerStubs } from './helpers/sfc'

const source = compileComponent('pages/empresas.vue', 'empresa-offer')
let app: App
afterEach(() => {
  app?.unmount()
  vi.unstubAllGlobals()
})

function mount(payments: { mercadopago?: boolean; paypal?: boolean }) {
  const summary = ref<{ tier: adFree.AdFreeTier } | null>(null)
  const push = vi.fn()
  const track = vi.fn()
  const stop = vi.fn()
  let visible: () => void = vi.fn()
  const autoImports = {
    computed,
    useRoute: () => ({ path: '/pt/empresas' }),
    useRouter: () => ({ push }),
    useLocalePath: () => (to: string) => `/pt${to}`,
    useAuthStore: () => ({}),
    useRuntimeConfig: () => ({ public: { adFree: payments } }),
    useTrack: () => track,
  }
  for (const [name, value] of Object.entries(autoImports)) vi.stubGlobal(name, value)
  const component = evaluateComponent(
    source,
    {
      ...autoImports,
      useAdFree: () => ({ summary }),
      useAdFreeOffer,
      defineOgImageComponent: vi.fn(),
      useSeoMeta: vi.fn(),
      useHead: vi.fn(),
    },
    {
      '~/utils/adFree': adFree,
      '~/utils/adFreeFunnel': funnel,
      '~/utils/apiKeys': apiKeys,
      '~/utils/competitorMonitor': monitor,
      '~/utils/newsletterFunnel': {
        observeFirstImpression: (_el: Element, callback: () => void) => {
          visible = callback
          return stop
        },
      },
    }
  )
  const root = document.createElement('div')
  app = createApp(component)
  registerStubs(app)
  for (const name of ['VBtn', 'VContainer', 'VRow', 'VCol', 'VCard']) {
    app.component(name, {
      setup:
        (_, { slots }) =>
        () =>
          h(name === 'VBtn' ? 'a' : 'div', slots.default?.()),
    })
  }
  app.mount(root)
  const button = () => root.querySelector<HTMLAnchorElement>('[data-cta="empresas-plan"]')
  return { root, button, summary, push, track, stop, show: () => visible() }
}

describe('Contratación del plan Empresa', () => {
  it('mide la vista real y abre la misma oferta en un clic o en una pestaña nueva', async () => {
    const { button, track, push, show } = mount({ mercadopago: true, paypal: true })
    await nextTick()
    expect(button()?.getAttribute('href')).toBe('/pt/cuenta/sin-publicidad?plan=empresa')
    expect(track).not.toHaveBeenCalled()
    show()
    expect(track).toHaveBeenCalledWith('view_promotion', {
      ...funnel.promotionParams('empresas'),
      content_path: '/pt/empresas',
    })
    button()!.click()
    expect(push).toHaveBeenCalledWith(button()?.getAttribute('href'))
    expect(track).toHaveBeenCalledWith('select_promotion', {
      ...funnel.promotionParams('empresas'),
      content_path: '/pt/empresas',
    })
  })

  it.each([
    ['mercadopago', 'UYU', 'USD'],
    ['paypal', 'USD', 'UYU'],
  ] as const)('con sólo %s anuncia los dos importes que se pueden pagar', (provider, yes, no) => {
    const { root } = mount({ [provider]: true })
    for (const prices of [adFree.AD_FREE_EMPRESA_MIN, adFree.AD_FREE_MONTHLY_PRICE.empresa]) {
      expect(root.textContent).toContain(adFree.formatAdFreeAmount(prices[yes], yes))
      expect(root.textContent).not.toContain(adFree.formatAdFreeAmount(prices[no], no))
    }
    expect(root.textContent).toContain('sin renovación automática')
    expect(root.textContent).toContain('hasta que canceles')
  })

  it('al reconocer una cuenta Empresa retira la oferta y conserva el acceso a la API', async () => {
    const { button, summary, root, stop } = mount({ mercadopago: true })
    summary.value = { tier: 'completo' }
    await nextTick()
    expect(button()).not.toBeNull()
    summary.value = { tier: 'empresa' }
    await nextTick()
    expect(button()).toBeNull()
    expect(stop).toHaveBeenCalledOnce()
    expect(root.querySelector('[data-cta="empresas-crear-clave"]')).not.toBeNull()
  })

  it('sin medios de pago conserva el contacto para acuerdos y oculta la compra', () => {
    const { root, button } = mount({})
    expect(button()).toBeNull()
    expect(root.querySelector('[data-cta="empresas-contacto"]')?.getAttribute('href')).toContain(
      `mailto:${apiKeys.API_CONTACT_EMAIL}`
    )
    expect(root.textContent).toContain('La redistribución de datos requiere un acuerdo aparte')
  })
})
