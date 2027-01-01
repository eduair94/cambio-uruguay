// @vitest-environment jsdom
import { computed, createApp, h, nextTick, reactive, ref, type App } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as offer from '../../composables/useAdFreeOffer'
import * as adFree from '../../utils/adFree'
import * as emailTypo from '../../utils/emailTypo'
import * as funnel from '../../utils/adFreeFunnel'
import * as apiKeys from '../../utils/apiKeys'
import * as alerts from '../../utils/leadAlerts'
import * as motion from '../../utils/motionPresets'
import * as leads from '../../utils/propertyLeads'
import * as propertyPanel from '../../utils/propertyPanel'
import * as messages from '../../utils/serverMessage'
import * as withdrawal from '../../utils/withdrawal'
import { compileComponent, evaluateComponent, registerStubs } from './helpers/sfc'

const apoyo = vi.hoisted(() => ({ arm: null as 'a' | 'b' | null }))
const apoyoModule = {
  countApoyo: vi.fn(),
  currentApoyoArm: () => apoyo.arm,
  rememberApoyoOrigin: (raw: unknown) => (raw === 'bloqueador' ? raw : null),
}
/** The card form, reduced to what the page gives it: `pay` is what the real one calls. */
const card = { pay: null as ((data: Record<string, unknown>) => Promise<void>) | null }
const cardModule = {
  __esModule: true,
  default: {
    props: ['publicKey', 'amount', 'email', 'submitLabel', 'pay'],
    setup(props: { amount: number; pay: (data: Record<string, unknown>) => Promise<void> }) {
      card.pay = props.pay
      return () => h('div', { 'data-testid': 'card-form' }, String(props.amount))
    },
  },
}

/** What this browser keeps: a card sent without an answer, and the claim token of its order. */
const cardTry = { orderId: null as string | null }
const claim = { stored: null as { orderId: string; token: string } | null }

/** The page's own waits (between two questions about a payment): off unless a test runs them. */
const waits = { run: false }

/** A cold page: the session is still being restored when the page mounts. */
const session = { restoring: undefined as Promise<void> | undefined }

const source = compileComponent('pages/cuenta/sin-publicidad.vue', 'payment-choice')
let app: App
afterEach(() => {
  app?.unmount()
  vi.unstubAllGlobals()
  sessionStorage.clear()
  apoyo.arm = null
  card.pay = null
  cardTry.orderId = null
  claim.stored = null
  session.restoring = undefined
  waits.run = false
})

function mount(query: Record<string, string>, account = false, mercadopagoPublicKey = '') {
  const checked = ref(true)
  const track = vi.fn()
  const push = vi.fn()
  const store = reactive({
    user: { uid: 'example', isAnonymous: !account },
    dialogOpen: false,
    openDialog: vi.fn(),
    closeDialog: vi.fn(),
    getToken: vi.fn(() => session.restoring),
    refreshUser: vi.fn(async () => {}),
  })
  const authFetch = vi.fn()
  const guestFetch = vi.fn()
  const summary = ref(null)
  const founder = ref<Record<string, unknown> | null>({
    open: true,
    spots: 100,
    daysLeft: 30,
    taken: 0,
    endsAt: adFree.AD_FREE_FOUNDER.endsAt,
  })
  const autoImports = {
    computed,
    useAuthStore: () => store,
    useRouter: () => ({ push, replace: async () => {} }),
    useTrack: () => track,
    useLocalePath: () => (path: string) => path,
    useRuntimeConfig: () => ({
      public: { adFree: { paypal: true, mercadopago: true, mercadopagoPublicKey } },
    }),
  }
  for (const [key, value] of Object.entries(autoImports)) vi.stubGlobal(key, value)
  const component = evaluateComponent(
    source,
    {
      ...autoImports,
      window,
      setTimeout: (run: () => void) => waits.run && setTimeout(run, 0),
      useSeoMeta: vi.fn(),
      useAdFreeOffer: offer.useAdFreeOffer,
      useRoute: () => ({ query, path: '/cuenta/sin-publicidad' }),
      useAuthFetch: () => ({ authFetch }),
      $fetch: guestFetch,
      useAdFree: () => ({ summary, refresh: vi.fn() }),
      useFounderOffer: () => ({
        open: ref(true),
        checked,
        offer: founder,
        ready: async () => {},
        reload: vi.fn(),
      }),
    },
    {
      '~/composables/useAdFreeOffer': offer,
      '~/composables/useApoyo': apoyoModule,
      '~/components/account/CardPayment.vue': cardModule,
      '~/utils/adFree': adFree,
      '~/utils/adFreeFunnel': funnel,
      '~/utils/motionPresets': motion,
      '~/utils/apiKeys': apiKeys,
      '~/utils/propertyLeads': leads,
      '~/utils/propertyPanel': propertyPanel,
      '~/utils/withdrawal': withdrawal,
      '~/utils/serverMessage': messages,
      '~/utils/emailTypo': emailTypo,
      '~/utils/leadAlerts': alerts,
      '~/utils/adFreeClaim': {
        readClaims: () => [],
        readClaim: () => claim.stored,
        rememberClaim: vi.fn(),
        readCardTry: () => cardTry.orderId,
        rememberCardTry: (orderId: string) => (cardTry.orderId = orderId),
        forgetCardTry: (orderId: string) => {
          if (cardTry.orderId === orderId) cardTry.orderId = null
        },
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
    'VSkeletonLoader',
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
  return { root, get, track, store, guestFetch, authFetch, push, checked, founder }
}

describe('Pago con tarjeta en la página', () => {
  const orderId = 'e'.repeat(24)
  const order = {
    provider: 'mercadopago',
    currency: 'UYU',
    amount: 199,
    period: 'once',
    plan: 'lector',
    founder: true,
  }
  const open = (query: Record<string, string> = {}) =>
    mount({ plan: 'lector', fundador: '1', tarjeta: '1', de: 'bloqueador', ...query }, false, 'k')

  it('cobra sin cuenta: crea la orden, manda la tarjeta y pide activar el aporte', async () => {
    apoyo.arm = 'b'
    vi.stubGlobal('scrollTo', vi.fn())
    const { get, root, guestFetch, store } = open()
    await nextTick()
    expect(get('card-form')?.textContent).toBe('199')
    expect(root.textContent).toContain('24 meses sin anuncios:')
    // The link already chose: nothing to scroll past between the offer and the card.
    expect(get('plan-empresa')).toBeNull()
    expect(get('ad-free-period')).toBeNull()
    guestFetch
      .mockResolvedValueOnce({ orderId, claimToken: 'f'.repeat(48) })
      .mockResolvedValueOnce({ status: 'approved', order })
    await card.pay!({ token: 't' })
    expect(guestFetch.mock.calls).toEqual([
      [
        '/api/me/ad-free/checkout',
        {
          method: 'POST',
          body: {
            provider: 'mercadopago',
            amount: 199,
            method: 'card',
            oneTimeChoice: 'lector',
            founder: true,
            arm: 'b',
            origin: 'bloqueador',
          },
        },
      ],
      [
        '/api/me/ad-free/card',
        { method: 'POST', body: { orderId, token: 'f'.repeat(48), card: { token: 't' } } },
      ],
    ])
    await nextTick()
    expect(root.textContent).toContain('¡Gracias por tu aporte! Falta un paso')
    expect(get('card-form')).toBeNull()
    expect(store.openDialog).not.toHaveBeenCalled()
  })

  it('un rechazo dice el motivo y reintenta sobre la misma orden', async () => {
    const { get, root, guestFetch } = open()
    await nextTick()
    guestFetch
      .mockResolvedValueOnce({ orderId, claimToken: 'f'.repeat(48) })
      .mockResolvedValue({ status: 'rejected', order, message: 'Revisá la fecha de vencimiento.' })
    await expect(card.pay!({ token: 't1' })).rejects.toThrow()
    await nextTick()
    expect(root.textContent).toContain('Revisá la fecha de vencimiento.')
    // Next to the button that was pressed, not above a form taller than the phone.
    const position = get('card-form')!.compareDocumentPosition(get('ad-free-error')!)
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(get('card-form')).not.toBeNull()
    await expect(card.pay!({ token: 't2' })).rejects.toThrow()
    expect(cardTry.orderId).toBeNull()
    const urls = guestFetch.mock.calls.map(c => c[0])
    expect(urls.filter(u => u === '/api/me/ad-free/checkout')).toHaveLength(1)
  })

  it('un correo que parece mal escrito frena el primer intento, antes de cobrar', async () => {
    vi.stubGlobal('scrollTo', vi.fn())
    const { get, guestFetch } = open()
    await nextTick()
    const typed = { token: 't', payer: { email: 'ana@gmial.com' } }
    await expect(card.pay!(typed)).rejects.toThrow('email doubt')
    await nextTick()
    expect(guestFetch).not.toHaveBeenCalled()
    expect(cardTry.orderId).toBeNull()
    expect(get('ad-free-email-doubt')?.textContent).toContain('ana@gmail.com')
    expect(get('card-form')).not.toBeNull()
    // It may be right: the same address again pays.
    guestFetch
      .mockResolvedValueOnce({ orderId, claimToken: 'f'.repeat(48) })
      .mockResolvedValueOnce({ status: 'approved', order })
    await card.pay!(typed)
    await nextTick()
    expect(guestFetch).toHaveBeenCalledTimes(2)
    expect(get('ad-free-email-doubt')).toBeNull()
    // Where a typo nobody can guess still has a fix: activating now, from this browser.
    expect(get('paid-email')?.textContent).toContain('ana@gmial.com')
  })

  it('cada correo dudoso pregunta una sola vez, aunque en el medio se pruebe otro', async () => {
    const { guestFetch } = open()
    await nextTick()
    const pay = (email: string) => card.pay!({ token: 't', payer: { email } })
    await expect(pay('ana@gmial.com')).rejects.toThrow('email doubt')
    guestFetch
      .mockResolvedValueOnce({ orderId, claimToken: 'f'.repeat(48) })
      .mockResolvedValue({ status: 'rejected', order })
    await expect(pay('ana@gmail.com')).rejects.toThrow('rejected')
    await expect(pay('Ana@gmial.com')).rejects.toThrow('rejected')
  })

  it('un pago en revisión también muestra el correo escrito', async () => {
    vi.stubGlobal('scrollTo', vi.fn())
    const { get, root, guestFetch } = open()
    await nextTick()
    guestFetch
      .mockResolvedValueOnce({ orderId, claimToken: 'f'.repeat(48) })
      .mockResolvedValueOnce({ status: 'pending', order })
    await card.pay!({ token: 't', payer: { email: 'ana@gmail.com' } })
    await nextTick()
    expect(root.textContent).toContain('Tu pago está pendiente')
    expect(get('paid-email')?.textContent).toContain('ana@gmail.com')
  })

  it('si el servidor deja de contestar por el tope, no dice que no se cobró', async () => {
    waits.run = true
    cardTry.orderId = orderId
    claim.stored = { orderId, token: 'f'.repeat(48) }
    const { root, guestFetch } = open()
    for (let i = 0; i < 5; i++) guestFetch.mockResolvedValueOnce({ status: 'none', order })
    guestFetch.mockRejectedValue(Object.assign(new Error('429'), { statusCode: 429 }))
    await vi.waitFor(() => expect(root.textContent).toContain('Todavía no tenemos la confirmación'))
    expect(guestFetch).toHaveBeenCalledTimes(6)
    expect(root.textContent).not.toContain('No se te cobró nada')
    expect(cardTry.orderId).toBe(orderId)
  })

  it('un correo bien escrito no pregunta nada', async () => {
    vi.stubGlobal('scrollTo', vi.fn())
    const { get, guestFetch } = open()
    await nextTick()
    guestFetch
      .mockResolvedValueOnce({ orderId, claimToken: 'f'.repeat(48) })
      .mockResolvedValueOnce({ status: 'approved', order })
    await card.pay!({ token: 't', payer: { email: 'ana@gmail.com' } })
    await nextTick()
    expect(guestFetch).toHaveBeenCalledTimes(2)
    expect(get('paid-email')?.textContent).toContain('ana@gmail.com')
  })

  it('una conexión cortada después de mandar la tarjeta pregunta, no dice que falló', async () => {
    const { root, guestFetch } = open()
    await nextTick()
    guestFetch
      .mockResolvedValueOnce({ orderId, claimToken: 'f'.repeat(48) })
      .mockRejectedValueOnce(new Error('network'))
    void card.pay!({ token: 't' })
    await vi.waitFor(() => expect(root.textContent).toContain('Consultar mi pago'))
    expect(root.textContent).not.toContain('No se te cobró nada')
    expect(cardTry.orderId).toBe(orderId)
  })

  it('al recargar después de una respuesta perdida pregunta por esa orden, sin otro formulario', async () => {
    cardTry.orderId = orderId
    claim.stored = { orderId, token: 'f'.repeat(48) }
    const { get, root, guestFetch } = open()
    guestFetch.mockResolvedValue({ status: 'approved', order, claimed: false })
    await vi.waitFor(() => expect(root.textContent).toContain('Falta un paso'))
    expect(guestFetch.mock.calls.map(c => c[0])).toEqual(['/api/ad-free/guest-confirm'])
    expect(get('card-form')).toBeNull()
  })

  it('después de cancelar en PayPal, una tarjeta sin respuesta se pregunta igual', async () => {
    const { root, guestFetch } = open({ orden: 'a'.repeat(24), cancelado: '1' })
    await vi.waitFor(() => expect(card.pay).not.toBeNull())
    guestFetch
      .mockResolvedValueOnce({ orderId, claimToken: 'f'.repeat(48) })
      .mockResolvedValueOnce({ status: 'unknown', order })
      .mockResolvedValue({ status: 'unknown', order, claimed: false })
    claim.stored = { orderId, token: 'f'.repeat(48) }
    await card.pay!({ token: 't' })
    await vi.waitFor(() =>
      expect(guestFetch.mock.calls.at(-1)![0]).toBe('/api/ad-free/guest-confirm')
    )
    expect(root.textContent).not.toContain('No se te cobró nada')
  })

  it('cancelar en PayPal contesta lo mismo aunque la sesión llegue después, y no pregunta', async () => {
    let restored!: () => void
    session.restoring = new Promise(resolve => (restored = resolve))
    const { get, root, store, guestFetch, authFetch } = open({
      orden: 'a'.repeat(24),
      cancelado: '1',
    })
    // Both ask: first the account that arrives, then the mount that was waiting for it.
    store.user = { uid: 'cuenta', isAnonymous: false }
    await vi.waitFor(() => expect(root.textContent).toContain('El pago no se completó'))
    restored()
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(root.textContent).toContain('El pago no se completó')
    expect(get('ad-free-pay')).not.toBeNull()
    const asked = [...guestFetch.mock.calls, ...authFetch.mock.calls].map(c => c[0])
    expect(asked).not.toContain('/api/me/ad-free/confirm')
  })

  it('con una tarjeta sin respuesta, el otro botón también pregunta antes', async () => {
    const { get, guestFetch } = open()
    await vi.waitFor(() => expect(get('ad-free-pay')).not.toBeNull())
    cardTry.orderId = orderId
    claim.stored = { orderId, token: 'f'.repeat(48) }
    guestFetch.mockResolvedValue({ status: 'pending', order, claimed: false })
    get('ad-free-pay')!.click()
    await vi.waitFor(() => expect(guestFetch).toHaveBeenCalled())
    expect(guestFetch.mock.calls[0]![0]).toBe('/api/ad-free/guest-confirm')
  })

  it('dos toques son un solo cobro, y mientras tanto no se abre otro pago', async () => {
    const { get, root, guestFetch } = open()
    await nextTick()
    let answer!: (value: unknown) => void
    guestFetch
      .mockResolvedValueOnce({ orderId, claimToken: 'f'.repeat(48) })
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)))
    const first = card.pay!({ token: 't' })
    await expect(card.pay!({ token: 't' })).rejects.toThrow('busy')
    get('ad-free-pay')!.click()
    await vi.waitFor(() => expect(guestFetch).toHaveBeenCalledTimes(2))
    answer({ status: 'approved', order })
    await first
    await nextTick()
    expect(root.textContent).toContain('Falta un paso')
    expect(guestFetch).toHaveBeenCalledTimes(2)
  })

  it('sin clave pública o en dólares, el único botón es el de la página del medio de pago', async () => {
    expect(mount({ plan: 'completo' }).get('ad-free-card')).toBeNull()
    app.unmount()
    expect(mount({ plan: 'completo', medio: 'paypal' }, false, 'k').get('ad-free-card')).toBeNull()
    app.unmount()
    expect(mount({ plan: 'completo' }, false, 'k').get('ad-free-card')).not.toBeNull()
  })

  it('el brazo decide qué oferta va arriba, salvo que el enlace ya lo diga', async () => {
    apoyo.arm = 'b'
    const text = async (query: Record<string, string>) => {
      const { get } = mount(query)
      await nextTick()
      const shown = get('ad-free-founder')!.textContent!
      app.unmount()
      return shown
    }
    expect(await text({})).toContain('24 meses')
    expect(await text({ periodo: 'mes', plan: 'lector', fundador: '1' })).toContain('al mes')
    apoyo.arm = 'a'
    expect(await text({})).toContain('al mes')
  })
})

describe('Caminos sin salida', () => {
  const orden = 'a'.repeat(24)
  const order = {
    provider: 'mercadopago',
    currency: 'UYU',
    amount: 199,
    period: 'once',
    plan: 'lector',
  }

  it('desde el enlace de la oferta, los demás planes quedan a un toque', async () => {
    const { get } = mount({ plan: 'lector', fundador: '1' })
    await nextTick()
    expect(get('ad-free-founder')).not.toBeNull()
    expect(get('plan-empresa')).toBeNull()
    get('founder-other-plans')!.click()
    await nextTick()
    for (const plan of adFree.AD_FREE_PLAN_ORDER) expect(get('plan-' + plan)).not.toBeNull()
    expect(get('founder-other-plans')).toBeNull()
  })

  it('mientras la oferta no llegó, guarda su lugar', async () => {
    const { get, checked, founder } = mount({ plan: 'lector', fundador: '1' })
    const offered = founder.value
    founder.value = null
    checked.value = false
    await nextTick()
    expect(get('ad-free-founder-wait')).not.toBeNull()
    expect(get('plan-empresa')).toBeNull()
    founder.value = offered
    checked.value = true
    await nextTick()
    expect(get('ad-free-founder-wait')).toBeNull()
    // Read again after a refusal: the offer stays where it is.
    checked.value = false
    await nextTick()
    expect(get('ad-free-founder-wait')).toBeNull()
  })

  it('«Volver al sitio» sin pagar ofrece pagar de nuevo, si Mercado Pago tampoco tiene un pago', async () => {
    waits.run = true
    const query = { orden, status: 'null', collection_status: 'null' }
    const { get, root, authFetch } = mount(query, true)
    authFetch.mockResolvedValue({ status: 'none', order })
    await vi.waitFor(() => expect(root.textContent).toContain('El pago no se completó'))
    expect(get('ad-free-pay')).not.toBeNull()
    // Twice: a payment made a second ago may not be in its search yet.
    expect(authFetch).toHaveBeenCalledTimes(2)
  })

  it('la dirección no decide: con un pago acreditado, da las gracias', async () => {
    const { get, root, authFetch } = mount({ orden, status: 'null' }, true)
    authFetch.mockResolvedValue({ status: 'approved', order, summary: { donations: [] } })
    await vi.waitFor(() => expect(root.textContent).toContain('¡Gracias por tu aporte!'))
    expect(get('ad-free-pay')).toBeNull()
  })

  it('un pago que no es de esta cuenta lo dice, en vez de ofrecer pagar otra vez', async () => {
    const { get, root, authFetch, store } = mount({ orden }, true)
    authFetch.mockRejectedValue(Object.assign(new Error('404'), { statusCode: 404 }))
    await vi.waitFor(() => expect(get('ad-free-missing')).not.toBeNull())
    expect(get('ad-free-pay')).toBeNull()
    // The right account signs in: the same order is asked about again.
    authFetch.mockResolvedValue({ status: 'approved', order, summary: { donations: [] } })
    store.user = { uid: 'la-que-pago', isAnonymous: false }
    await vi.waitFor(() => expect(root.textContent).toContain('¡Gracias por tu aporte!'))
    expect(authFetch.mock.calls.at(-1)![1].body).toEqual({ orderId: orden })
  })

  it('«Atrás» desde la página del medio de pago pregunta por ese pago antes de ofrecer otro', async () => {
    const { get, root, guestFetch } = mount({ plan: 'completo' })
    guestFetch.mockResolvedValue({ orderId: orden, url: '/mock', claimToken: 'f'.repeat(48) })
    claim.stored = { orderId: orden, token: 'f'.repeat(48) }
    get('ad-free-pay')!.click()
    await vi.waitFor(() => expect(guestFetch).toHaveBeenCalledTimes(1))
    await new Promise(resolve => setTimeout(resolve, 0))
    get('ad-free-pay')!.click()
    expect(guestFetch).toHaveBeenCalledTimes(1)
    waits.run = true
    const unpaid = { ...order, plan: 'completo', amount: 590 }
    guestFetch.mockResolvedValue({ status: 'none', order: unpaid, claimed: false })
    const back = () =>
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    back()
    await vi.waitFor(() => expect(root.textContent).toContain('El pago no se completó'))
    expect(guestFetch.mock.calls.at(-1)![0]).toBe('/api/ad-free/guest-confirm')
    expect(get('ad-free-pay')?.textContent).toContain('590')
    // A second try, paid this time, and «Atrás» again: never «no se te cobró nada».
    waits.run = false
    const second = 'b'.repeat(24)
    guestFetch.mockResolvedValue({ orderId: second, url: '/mock', claimToken: 'f'.repeat(48) })
    get('ad-free-pay')!.click()
    await vi.waitFor(() =>
      expect(guestFetch.mock.calls.at(-1)![0]).toBe('/api/me/ad-free/checkout')
    )
    await new Promise(resolve => setTimeout(resolve, 0))
    guestFetch.mockResolvedValue({ status: 'approved', order: unpaid, claimed: false })
    back()
    await vi.waitFor(() => expect(root.textContent).toContain('Falta un paso'))
    expect(guestFetch.mock.calls.at(-1)![1].body.orderId).toBe(second)
    expect(get('ad-free-pay')).toBeNull()
  })
})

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
    expect(get('ad-free-pay')?.textContent).toMatch(/Aportar con PayPal:\s*US\$\u00A04\s+al mes/)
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
    expect(get('ad-free-pay')?.textContent).toMatch(/Aportar con PayPal:\s*US\$\u00A09\s+al mes/)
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
    expect(get('ad-free-pay')?.textContent).toMatch(/\$\u00A029\s+al mes/)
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
    expect(get('ad-free-pay')?.textContent).toMatch(
      /Aportar con Mercado Pago:\s*\$\u00A099\s+al mes/
    )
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
