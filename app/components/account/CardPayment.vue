<!--
  El formulario de tarjeta de Mercado Pago dentro de la página (Card Payment Brick). Los datos de la
  tarjeta se escriben en marcos de Mercado Pago: el sitio recibe un token de un solo uso y lo manda a
  cobrar (server/api/me/ad-free/card.post.ts). La biblioteca se baja recién cuando se abre esto.

  `pay` cobra y resuelve; si rechaza, el formulario queda listo para otro intento y el motivo lo
  muestra la página. `unavailable` avisa que el formulario no cargó (red, extensión): la página ofrece
  la de Mercado Pago.
-->
<template>
  <section aria-label="Pago con tarjeta" data-testid="card-payment">
    <LoadingState v-if="!ready" label="Abriendo el formulario de la tarjeta…" min-height="320px" />
    <div :id="containerId" class="notranslate" />
  </section>
</template>

<script lang="ts">
import { useTheme } from 'vuetify'

const SDK_URL = 'https://sdk.mercadopago.com/js/v2'
const LOAD_TIMEOUT_MS = 15_000

interface Brick {
  unmount(): void
}
interface MercadoPagoSdk {
  bricks(): {
    create(
      name: 'cardPayment',
      container: string,
      settings: Record<string, unknown>
    ): Promise<Brick>
  }
}
type MercadoPagoConstructor = new (key: string, options: { locale: string }) => MercadoPagoSdk

let sdk: Promise<MercadoPagoConstructor> | null = null

/** Una sola vez por página; si falla, el próximo intento vuelve a pedirla. */
function loadSdk(): Promise<MercadoPagoConstructor> {
  const scope = window as unknown as { MercadoPago?: MercadoPagoConstructor }
  sdk ??= new Promise<MercadoPagoConstructor>((resolve, reject) => {
    if (scope.MercadoPago) return resolve(scope.MercadoPago)
    const script = document.createElement('script')
    script.src = SDK_URL
    script.async = true
    script.onload = () =>
      scope.MercadoPago ? resolve(scope.MercadoPago) : reject(new Error('sdk empty'))
    script.onerror = () => {
      script.remove()
      reject(new Error('sdk blocked'))
    }
    document.head.append(script)
  }).catch(error => {
    sdk = null
    throw error
  })
  return sdk
}
</script>

<script setup lang="ts">
const props = defineProps<{
  publicKey: string
  amount: number
  /** El correo de la cuenta: con él, el formulario no lo pide. */
  email: string
  /** Texto del botón de pagar, con el monto. */
  submitLabel: string
  pay: (card: Record<string, unknown>) => Promise<void>
}>()
const emit = defineEmits<{ ready: []; unavailable: [] }>()

const theme = useTheme()
const containerId = `tarjeta-${useId().replace(/[^\w-]/g, '')}`
const ready = ref(false)
let brick: Brick | null = null
let settled = false
let gone = false
let timer: ReturnType<typeof setTimeout> | undefined

/** Sus campos llegan sin nombre: con un lector de pantalla eran tres cuadros de texto iguales. */
const FIELD_NAMES = {
  cardNumber: 'Número de tarjeta',
  expirationDate: 'Vencimiento',
  securityCode: 'Código de seguridad',
}
function nameFields() {
  const form = document.getElementById(containerId)
  for (const [field, label] of Object.entries(FIELD_NAMES)) {
    const frame = form?.querySelector(`iframe[name="${field}"]`)
    frame?.setAttribute('title', label)
    frame?.closest('[id$="-container"]')?.setAttribute('aria-label', label)
  }
  form?.querySelector('select:not([aria-label])')?.setAttribute('aria-label', 'Tipo de documento')
}

function giveUp() {
  if (settled || gone) return
  settled = true
  emit('unavailable')
}

onMounted(async () => {
  timer = setTimeout(giveUp, LOAD_TIMEOUT_MS)
  try {
    const MercadoPago = await loadSdk()
    if (gone || settled) return
    const { colors, dark } = theme.current.value
    const created = await new MercadoPago(props.publicKey, { locale: 'es-UY' })
      .bricks()
      .create('cardPayment', containerId, {
        initialization: {
          amount: props.amount,
          ...(props.email ? { payer: { email: props.email } } : {}),
        },
        customization: {
          paymentMethods: { minInstallments: 1, maxInstallments: 1 },
          visual: {
            hideFormTitle: true,
            texts: { formSubmit: props.submitLabel },
            style: {
              theme: dark ? 'dark' : 'default',
              customVariables: {
                baseColor: String(colors.primary),
                // El tema oscuro del formulario escribe en negro sobre el botón azul.
                buttonTextColor: String(colors['on-primary']),
                borderRadiusMedium: '8px',
              },
            },
          },
        },
        callbacks: {
          onReady: () => {
            if (settled || gone) return
            settled = true
            ready.value = true
            nameFields()
            emit('ready')
          },
          onSubmit: (card: Record<string, unknown>) => props.pay(card),
          // Field errors (a wrong digit) are `non_critical`: the form shows them itself.
          onError: (error: { type?: string }) => {
            if (error?.type !== 'non_critical') giveUp()
          },
        },
      })
    if (gone) created.unmount()
    else brick = created
  } catch {
    giveUp()
  }
})

onBeforeUnmount(() => {
  gone = true
  clearTimeout(timer)
  brick?.unmount()
})
</script>
