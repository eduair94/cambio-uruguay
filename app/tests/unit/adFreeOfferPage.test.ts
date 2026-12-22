// @vitest-environment jsdom
import { computed, createApp, h, nextTick, reactive, ref, type App } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as offer from '../../composables/useAdFreeOffer'
import * as adFree from '../../utils/adFree'
import * as funnel from '../../utils/adFreeFunnel'
import * as apiKeys from '../../utils/apiKeys'
import * as alerts from '../../utils/leadAlerts'
import * as motion from '../../utils/motionPresets'
import * as leads from '../../utils/propertyLeads'
import { compileComponent, evaluateComponent, registerStubs } from './helpers/sfc'

const source = compileComponent('pages/cuenta/sin-publicidad.vue', 'payment-choice')
let app: App
afterEach(() => {
  app?.unmount()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

function mount(query: Record<string, string>, account = false) {
  const checked = ref(true)
  const track = vi.fn()
  const push = vi.fn()
  const store = reactive({
    user: { uid: 'example', isAnonymous: !account },
    dialogOpen: false,
    openDialog: vi.fn(),
    closeDialog: vi.fn(),
    getToken: vi.fn(),
  })
  const authFetch = vi.fn()
  const guestFetch = vi.fn()
  const summary = ref(null)
  const autoImports = {
    computed,
    useAuthStore: () => store,
    useRouter: () => ({ push, replace: async () => {} }),
    useTrack: () => track,
    useLocalePath: () => (path: string) => path,
    useRuntimeConfig: () => ({ public: { adFree: { paypal: true, mercadopago: true } } }),
  }
  for (const [key, value] of Object.entries(autoImports)) vi.stubGlobal(key, value)
  const component = evaluateComponent(
    source,
    {
      ...autoImports,
      window,
      setTimeout: vi.fn(),
      useSeoMeta: vi.fn(),
      useAdFreeOffer: offer.useAdFreeOffer,
      useRoute: () => ({ query, path: '/cuenta/sin-publicidad' }),
      useAuthFetch: () => ({ authFetch }),
      $fetch: guestFetch,
      useAdFree: () => ({ summary, refresh: vi.fn() }),
      useFounderOffer: () => ({
        open: ref(true),
        checked,
        offer: ref({
          open: true,
          spots: 100,
          daysLeft: 30,
          taken: 0,
          endsAt: adFree.AD_FREE_FOUNDER.endsAt,
        }),
        ready: async () => {},
        reload: vi.fn(),
      }),
    },
    {
      '~/composables/useAdFreeOffer': offer,
      '~/utils/adFree': adFree,
      '~/utils/adFreeFunnel': funnel,
      '~/utils/motionPresets': motion,
      '~/utils/apiKeys': apiKeys,
      '~/utils/propertyLeads': leads,
      '~/utils/leadAlerts': alerts,
      '~/utils/adFreeClaim': {
        readClaims: () => [],
        readClaim: () => null,
        rememberClaim: vi.fn(),
      },
    }
  )
  app = createApp(component)
  registerStubs(app)
  for (const tag of [
    'VContainer',
    'VAlert',
    'VBtn',
    'VChip',
    'VProgressLinear',
    'VBtnToggle',
    'VRadioGroup',
    'VRadio',
    'VCheckbox',
    'VTextField',
    'VTable',
    'ConfirmRemoveDialog',
    'LoadingState',
    'VExpansionPanels',
    'VExpansionPanel',
    'VExpansionPanelText',
  ]) {
    app.component(tag, {
      setup:
        (_, { slots }) =>
        () =>
          h(tag === 'VBtn' ? 'button' : 'div', slots.default?.() ?? slots.label?.()),
    })
  }
  const root = document.createElement('div')
  app.mount(root)
  const get = (id: string) => root.querySelector<HTMLElement>('[data-testid="' + id + '"]')
  return { root, get, track, store, guestFetch, authFetch, push, checked }
}

describe('Página de aportes', () => {
  it('muestra el precio elegido, mantiene las alternativas y no ofrece Lector por encima de Empresa', async () => {
    const { root, get, track } = mount({ plan: 'empresa' })
    expect(root.querySelector('h1')?.textContent).toContain('Empresa')
    expect(get('ad-free-founder')).toBeNull()
    expect(get('direct-price')?.textContent).toContain('$\u00A02.000')
    expect(root.textContent).toContain('$\u00A01.588')
    expect(root.textContent).not.toContain('Prefiero aportar otro monto')
    root.querySelectorAll<HTMLButtonElement>('.sin-publicidad__provider')[1]!.click()
    await nextTick()
    expect(get('direct-price')?.textContent).toContain('US$\u00A050')
    expect(root.textContent).toContain('US$\u00A058')
    get('compare-plans')!.click()
    await nextTick()
    for (const plan of adFree.AD_FREE_PLAN_ORDER) expect(get('plan-' + plan)).not.toBeNull()
    expect(root.textContent).toContain('Prefiero aportar otro monto')
    expect(get('ad-free-pay')?.textContent).toContain('US$\u00A050')
    expect(track).toHaveBeenCalledTimes(1)
  })

  it('un invitado puede pagar una vez sin registrarse y se mide la elección enviada', async () => {
    const { get, track, guestFetch, store } = mount({ plan: 'completo' })
    guestFetch.mockResolvedValue({ orderId: 'abc', url: '/mock' })
    get('ad-free-pay')!.click()
    await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(2))
    expect(guestFetch).toHaveBeenCalledWith('/api/me/ad-free/checkout', {
      method: 'POST',
      body: { provider: 'mercadopago', oneTimeChoice: 'completo', amount: 590 },
    })
    expect(store.openDialog).not.toHaveBeenCalled()
    expect(track).toHaveBeenCalledWith(
      'begin_checkout',
      expect.objectContaining({
        currency: 'UYU',
        items: [
          expect.objectContaining({ item_category2: 'pago-unico', item_variant: 'completo' }),
        ],
      })
    )
  })

  it('la suscripción pide una cuenta real al invitado y vuelve a PayPal sin cobrar sola', async () => {
    const { get, store, push, authFetch, track } = mount({
      plan: 'completo',
      periodo: 'mes',
      medio: 'paypal',
    })
    expect(get('direct-price')?.textContent).toContain('US$\u00A04')
    get('ad-free-pay')!.click()
    expect(store.openDialog).toHaveBeenCalledWith('ad-free')
    expect(push).not.toHaveBeenCalled()
    expect(track).toHaveBeenCalledWith('ad_free_sign_in_prompt', { creative_slot: 'monthly' })
    store.user.isAnonymous = false
    await nextTick()
    expect(push).toHaveBeenCalledWith(
      '/cuenta/sin-publicidad?periodo=mes&plan=completo&medio=paypal'
    )
    expect(get('ad-free-pay')?.textContent).toContain('US$\u00A04 por mes con PayPal')
    expect(authFetch).not.toHaveBeenCalled()
  })

  it('al cancelar en PayPal recupera la última elección de esa orden sin volver a cobrar', async () => {
    const orden = 'b'.repeat(24)
    sessionStorage.setItem(
      'cu_adfree_paypal_retry',
      JSON.stringify({ orderId: orden, period: 'month', plan: 'empresa' })
    )
    const { get, root, authFetch, track } = mount({ orden, cancelado: '1' }, true)
    await vi.waitFor(() => expect(root.querySelector('h1')?.textContent).toContain('Empresa'))
    expect(get('ad-free-pay')?.textContent).toContain('US$\u00A09 por mes con PayPal')
    expect(authFetch).not.toHaveBeenCalled()
    expect(track).not.toHaveBeenCalled()
  })

  it('una vuelta sin sesión ni comprobante pide verificar el estado sin dar el pago por hecho', async () => {
    const { get, root, track } = mount({ orden: 'c'.repeat(24) })
    await vi.waitFor(() => expect(root.textContent).toContain('Consultar mi pago'))
    expect(root.textContent).not.toContain('El pago ya está hecho')
    expect(get('ad-free-pay')).toBeNull()
    expect(track).not.toHaveBeenCalled()
  })

  it('espera a resolver el precio de Lector antes de permitir un pago mensual', async () => {
    const { get, checked, authFetch } = mount({ plan: 'lector', periodo: 'mes' }, true)
    checked.value = false
    await nextTick()
    expect(get('ad-free-pay')?.hasAttribute('disabled')).toBe(true)
    get('ad-free-pay')!.click()
    expect(authFetch).not.toHaveBeenCalled()
    checked.value = true
    await nextTick()
    expect(get('ad-free-pay')?.hasAttribute('disabled')).toBe(false)
    expect(get('ad-free-pay')?.textContent).toContain('$\u00A029 por mes')
  })

  it('mide el precio fundador después de consultar la oferta real', async () => {
    const { get, track } = mount({ plan: 'lector', periodo: 'mes' })
    await vi.waitFor(() => expect(track).toHaveBeenCalledTimes(1))
    expect(get('ad-free-founder')).not.toBeNull()
    expect(track).toHaveBeenCalledWith(
      'view_item',
      expect.objectContaining({
        value: adFree.AD_FREE_FOUNDER.price.UYU,
        items: [expect.objectContaining({ item_category3: 'fundador' })],
      })
    )
  })

  it('recupera la elección rechazada por el medio de pago sin generar una compra', async () => {
    const { get, root, authFetch, track } = mount({ orden: 'd'.repeat(24) }, true)
    authFetch.mockResolvedValue({
      status: 'rejected',
      order: {
        provider: 'mercadopago',
        currency: 'UYU',
        amount: 99,
        period: 'month',
        plan: 'completo',
      },
    })
    await vi.waitFor(() => expect(root.textContent).toContain('El pago no se completó'))
    expect(get('ad-free-pay')?.textContent).toContain('$\u00A099 por mes con Mercado Pago')
    expect(track).not.toHaveBeenCalled()
  })

  it('usa el plan confirmado al volver del proveedor, sin prometer teléfonos a Lector', async () => {
    const id = 'a'.repeat(24)
    const { track, root, authFetch } = mount({ orden: id }, true)
    authFetch.mockResolvedValue({
      status: 'approved',
      summary: { tier: 'aporte', donations: [] },
      order: {
        provider: 'paypal',
        currency: 'USD',
        amount: 2,
        period: 'month',
        plan: 'lector',
        founder: false,
      },
    })
    await vi.waitFor(() => expect(root.textContent).toContain('¡Gracias por tu aporte!'))
    expect(root.textContent).not.toContain('Ya podés ver y descargar')
    expect(root.querySelector('[data-testid="ad-free-pay"]')).toBeNull()
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith(
      'purchase',
      expect.objectContaining({
        transaction_id: id,
        currency: 'USD',
        value: 2,
        items: [expect.objectContaining({ item_variant: 'lector', item_category2: 'mensual' })],
      })
    )
  })
})
