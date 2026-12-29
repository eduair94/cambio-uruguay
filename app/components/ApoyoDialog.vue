<!--
  El aviso a quien usa un bloqueador (utils/apoyo.ts, docs/app/APOYO_BLOQUEADOR.md): permitir los
  anuncios o apoyar. Nunca es un muro: se cierra y no vuelve en 30 días. Lo abre useApoyoNotice desde
  la segunda página con anuncios.

  La prueba A/B `apoyo` decide qué va primero: `a`, permitir; `b`, la oferta de los primeros. Las dos
  salidas están siempre, al mismo precio. Cada límite que se nombra (lugares, fecha) es el que hace
  cumplir el servidor.

  Cada frase se traduce sola a 38 idiomas: nombra lo suyo entero («bloqueador» a secas salió «crema
  solar») y no termina en el verbo que espera la cifra.

  El nombre del archivo y las clases no dicen «anuncio» ni «bloqueador» a propósito: las listas de los
  bloqueadores esconden lo que se llama así.
-->
<template>
  <VDialog v-model="open" max-width="440" :aria-labelledby="titleId" @update:model-value="onModel">
    <VCard variant="elevated" data-testid="apoyo">
      <DialogHeader
        :title="helping ? 'Cómo permitir los anuncios' : 'Estás usando un bloqueador de anuncios'"
        :title-id="titleId"
        close-label="Cerrar"
        :back-label="helping ? 'Volver' : ''"
        @back="helping = false"
        @close="dismiss"
      />
      <VCardText v-if="helping">
        <StepList>
          <StepListItem :n="1">
            Tocá el ícono de tu bloqueador de anuncios, al lado de la dirección de la página.
          </StepListItem>
          <StepListItem :n="2">Desactivalo en este sitio.</StepListItem>
          <StepListItem :n="3">Recargá la página.</StepListItem>
        </StepList>
        <p class="mt-4">
          En Brave, es el ícono del león. Si bloqueás los anuncios desde la red o el DNS, agregá
          este sitio a las excepciones.
        </p>
        <div class="apoyo__actions">
          <VBtn color="primary" variant="flat" block prepend-icon="mdi-refresh" @click="reload">
            Recargar la página
          </VBtn>
        </div>
      </VCardText>

      <VCardText v-else-if="arm === 'b'">
        <p>
          El bloqueador de anuncios sólo funciona en este navegador. Con un aporte, no ves anuncios
          en ninguno de tus dispositivos y el sitio sigue gratis para todos.
        </p>
        <div v-if="founder?.open" class="apoyo__offer">
          <p class="apoyo__eyebrow">{{ founderSpotsText(founder) }}</p>
          <p class="apoyo__price">
            {{ founderMonths }} meses sin anuncios por <b>{{ oncePrice }}</b>
          </p>
          <p>
            Un solo pago, sin renovación. La oferta cierra el <span>{{ closeDate }}</span
            >. Después de esa fecha, el mismo aporte da {{ normalMonths }} meses: perdés un año
            entero.
          </p>
        </div>
        <div class="apoyo__actions">
          <VBtn color="primary" variant="flat" block data-testid="apoyo-support" @click="support">
            <span v-if="founder?.open">Quiero los {{ founderMonths }} meses</span>
            <span v-else
              >{{ normalMonths }} meses sin anuncios por <b>{{ oncePrice }}</b></span
            >
          </VBtn>
          <VBtn variant="outlined" block data-testid="apoyo-allow" @click="allow">
            Permitir anuncios
          </VBtn>
          <VBtn variant="text" block @click="dismiss">Ahora no</VBtn>
        </div>
      </VCardText>

      <VCardText v-else>
        <p>Los anuncios pagan este sitio gratuito.</p>
        <div class="apoyo__actions">
          <VBtn color="primary" variant="flat" block data-testid="apoyo-allow" @click="allow">
            Permitir anuncios
          </VBtn>
          <VBtn variant="outlined" block data-testid="apoyo-support" @click="support">
            <span
              >Apoyar desde <b>{{ monthPrice }}</b> al mes</span
            >
          </VBtn>
          <p v-if="founder?.open" class="apoyo__note">
            Precio de socio fundador hasta el <span>{{ closeDate }}</span
            >. El precio no aumenta mientras mantengas tu aporte. <span>Precio normal:</span>{{ ' '
            }}<span>{{ normalMonthPrice }}</span
            >.
          </p>
          <VBtn variant="text" block @click="dismiss">Ahora no</VBtn>
        </div>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import {
  closeApoyoFor30Days,
  countApoyo,
  currentApoyoArm,
  expectAdsAllowed,
} from '~/composables/useApoyo'
import {
  AD_FREE_FOUNDER,
  AD_FREE_FOUNDER_ONCE,
  AD_FREE_MONTHLY_PRICE,
  AD_FREE_MONTHS,
  AD_FREE_PLAN_MIN,
  formatAdFreeAmount,
  type AdFreeCurrency,
} from '~/utils/adFree'
import {
  FOUNDER_ONCE_QUERY,
  FOUNDER_QUERY,
  founderCloseDate,
  founderSpotsText,
} from '~/utils/adFreeFunnel'

const open = ref(false)
const helping = ref(false)
const titleId = useId()
const router = useRouter()
const { offerPath } = useAdFreeOffer()
const { offer: founder, ready: founderReady } = useFounderOffer()
const { scriptAllowed } = useAds()
const arm = currentApoyoArm()

const configured = useRuntimeConfig().public.adFree as { mercadopago?: boolean } | undefined
const currency: AdFreeCurrency = configured?.mercadopago ? 'UYU' : 'USD'
const founderMonths = AD_FREE_FOUNDER_ONCE.months
const normalMonths = AD_FREE_MONTHS
const oncePrice = formatAdFreeAmount(AD_FREE_PLAN_MIN.lector[currency], currency)
const normalMonthPrice = formatAdFreeAmount(AD_FREE_MONTHLY_PRICE.lector[currency], currency)
const monthPrice = computed(() =>
  founder.value?.open
    ? formatAdFreeAmount(AD_FREE_FOUNDER.price[currency], currency)
    : normalMonthPrice
)
const closeDate = founderCloseDate(AD_FREE_FOUNDER.endsAt)

onMounted(async () => {
  // The offer first: opening with one price and changing it under the reader's finger is a trap.
  await founderReady()
  if (!scriptAllowed.value) return
  open.value = true
  countApoyo('visto')
  // From here on it is quiet for 30 days, however the reader leaves: a closed tab counts too.
  closeApoyoFor30Days()
})

function dismiss() {
  if (!helping.value) countApoyo('cerrar')
  open.value = false
}

/** A tap outside or Escape: VDialog already closed it. */
function onModel(shown: boolean) {
  if (!shown && !helping.value) countApoyo('cerrar')
}

function allow() {
  countApoyo('permitir')
  helping.value = true
}

function reload() {
  expectAdsAllowed()
  window.location.reload()
}

function support() {
  countApoyo('apoyar')
  open.value = false
  const query = arm === 'b' ? FOUNDER_ONCE_QUERY : FOUNDER_QUERY
  void router.push(`${offerPath.value}?${query}&de=bloqueador`)
}
</script>

<style scoped>
.apoyo__offer {
  padding: 16px;
  border: 1px solid rgb(var(--v-theme-primary));
  border-radius: 12px;
  background: rgba(var(--v-theme-primary), 0.06);
}

.apoyo__offer p:last-child {
  margin-bottom: 0;
}

.apoyo__eyebrow {
  margin-bottom: 4px;
  color: var(--cu-primary-ink);
  font-size: var(--cu-font-meta);
  font-weight: 700;
}

.apoyo__price {
  margin-bottom: 8px;
  font-size: var(--cu-font-lead);
  font-weight: 600;
}

.apoyo__actions {
  display: grid;
  gap: 8px;
  margin-top: 20px;
}

.apoyo__actions .v-btn {
  height: auto;
  min-height: 44px;
  padding-block: 8px;
}

.apoyo__actions :deep(.v-btn__content) {
  white-space: normal;
}

.apoyo__note {
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-secondary);
}
</style>
