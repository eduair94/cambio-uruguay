<!--
  «Informar posible alquiler» y su diálogo. `menu` es la forma de las tarjetas: el botón vive en el
  menú de tres puntos y el aviso (`AvailabilityNotice`) lo pone la tarjeta donde se lee.
-->
<template>
  <div ref="root" class="availability-report" data-testid="rental-availability-report">
    <RentalsAvailabilityNotice
      v-if="!menu"
      :summary="shownSummary"
      class="availability-report__summary"
    />
    <VMenu v-if="menu && validOffers.length" location="top end">
      <template #activator="{ props: activatorProps }">
        <VBtn
          v-bind="activatorProps"
          icon="mdi-dots-vertical"
          size="44"
          variant="text"
          color="link"
          :aria-label="`${t('options')}: ${title || selected?.title || sourceLabel(selected)}`"
        />
      </template>
      <VList border>
        <VListItem
          prepend-icon="mdi-flag-outline"
          :title="t(shownSummary?.count ? 'review' : 'report')"
          data-cta="rental-report-unavailable"
          data-testid="rental-report-option"
          @click="show"
        />
      </VList>
    </VMenu>
    <VBtn
      v-else-if="validOffers.length"
      variant="text"
      size="small"
      append-icon="mdi-flag-outline"
      class="availability-report__trigger cu-btn-flush"
      data-cta="rental-report-unavailable"
      :aria-label="`${t(shownSummary?.count ? 'review' : 'report')}: ${title || selected?.title || sourceLabel(selected)}`"
      @click="show"
      >{{ t(shownSummary?.count ? 'review' : 'report') }}</VBtn
    >
    <VDialog
      v-if="open"
      :model-value="open"
      max-width="480"
      scrollable
      :persistent="saving"
      :close-on-back="false"
      :aria-labelledby="headingId"
      @update:model-value="
        value => {
          if (!value) close()
        }
      "
      @after-enter="heading?.focus({ preventScroll: true })"
      @after-leave="restoreFocus"
    >
      <section class="availability-dialog">
        <DialogHeader
          ref="heading"
          :title="t('title')"
          :title-id="headingId"
          :close-label="t('close')"
          :disabled="saving"
          @close="close"
        />
        <div class="availability-dialog__body" :aria-busy="loading || saving">
          <VSelect
            v-if="validOffers.length > 1"
            v-model="selectedKey"
            :items="offerChoices"
            :label="t('advert')"
            :disabled="saving"
            variant="outlined"
            density="comfortable"
            hide-details
          />
          <p class="availability-dialog__source">
            {{ t('source', { source: sourceLabel(selected) }) }}
          </p>
          <p v-if="selected?.title" class="availability-dialog__title">{{ selected.title }}</p>
          <a
            v-if="selectedUrl"
            :href="selectedUrl"
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            <span>{{ t('original') }}</span>
            <VIcon icon="mdi-open-in-new" size="16" aria-hidden="true" />
          </a>
          <p class="availability-dialog__hint">{{ t('explanation') }}</p>
          <ul v-if="validOffers.length > 1" class="availability-dialog__sources">
            <li v-for="entry in validOffers" :key="availability.key(entry)">
              <strong>{{ sourceLabel(entry) }}</strong
              >:
              {{
                t(
                  'reportCount',
                  { n: number(summaryFor(entry)?.count || 0) },
                  summaryFor(entry)?.count || 0
                )
              }}
            </li>
          </ul>
          <p v-if="validOffers.length > 1" class="availability-dialog__hint">
            {{ t('groupHint') }}
          </p>
          <RentalsAvailabilityNotice
            :summary="selectedSummary"
            undated
            class="availability-report__summary"
          />
          <LoadingState v-if="loading" :label="`${t('review')}…`" />
          <p v-else-if="feedback" class="availability-dialog__notice" role="status">
            {{ t(feedback) }}
          </p>
          <div v-if="error" role="alert" class="availability-dialog__error">
            <p>{{ t(errorMessage) }}</p>
            <VBtn v-if="error !== 'report_changed'" variant="text" @click="load">{{
              t('retry')
            }}</VBtn>
          </div>
          <template v-if="!loading && !feedback">
            <p v-if="availability.currentKeys.value[selectedKey] === null && !ownState?.reported">
              {{ t('unavailable') }}
            </p>
            <div v-else-if="needsAccount">
              <p>{{ t('account') }}</p>
              <p class="availability-dialog__hint">{{ t('loginHint') }}</p>
            </div>
            <p v-else-if="ownState && !ownState.canReport && !ownState.reported">
              {{ t('unavailable') }}
            </p>
            <template v-else-if="ownState">
              <p>{{ t(ownState.reported ? 'own' : 'question') }}</p>
              <p
                v-if="ownState.reported && date(ownState.expiresAt)"
                class="availability-dialog__hint"
              >
                {{ t('expires', { date: date(ownState.expiresAt) }) }}
              </p>
            </template>
          </template>
        </div>
        <footer>
          <VBtn variant="text" :disabled="saving" @click="close">{{ t('close') }}</VBtn>
          <VBtn
            v-if="!needsAccount && (ownState?.canReport || ownState?.reported) && !feedback"
            :disabled="loading || Boolean(error && error !== 'report_changed')"
            :loading="saving"
            variant="flat"
            color="primary"
            @click="submit"
            >{{ t(ownState.reported ? 'withdraw' : 'confirm') }}</VBtn
          >
          <VBtn
            v-else-if="
              needsAccount &&
              !loading &&
              !feedback &&
              availability.currentKeys.value[selectedKey] !== null
            "
            variant="flat"
            color="primary"
            @click="signIn"
            >{{ t('login') }}</VBtn
          >
        </footer>
      </section>
    </VDialog>
  </div>
</template>

<script setup lang="ts">
import { RENTAL_SOURCE_LABEL } from '~/utils/rentals'
import { rentalDate, rentalMoney } from '~/utils/rentalPresentation'
import { rentalSavedSafeUrl } from '~/utils/rentalSaved'
import type {
  RentalAvailabilityAdvert,
  RentalAvailabilitySummary,
} from '~/utils/rentalAvailability'
import { rentalAvailabilityMessages } from '~/utils/rentalAvailabilityMessages'

interface DisplayAdvert extends RentalAvailabilityAdvert {
  title?: string
  url?: string
  sellerName?: string
  price?: number | { amount: number; currency: 'UYU' | 'USD' }
  currency?: 'UYU' | 'USD'
  availability?: RentalAvailabilitySummary
}
const props = defineProps<{
  offers: DisplayAdvert[]
  summary?: RentalAvailabilitySummary
  title?: string
  preferred?: RentalAvailabilityAdvert
  /** El botón adentro de un menú de tres puntos, sin el aviso. */
  menu?: boolean
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalAvailabilityMessages })
const availability = useRentalAvailability()
const id = useId()
const headingId = `availability-heading-${id}`
const root = ref<HTMLElement | null>(null)
const heading = ref<{ focus: (options?: FocusOptions) => void } | null>(null)
const selectedKey = ref('')
const loading = ref(false)
const feedback = ref('')
const error = ref('')
const needsAccount = computed(
  () => !availability.auth.user?.uid || ['auth_required', 'account_required'].includes(error.value)
)
let request = 0
let activator: HTMLElement | null = null
const open = computed(() => availability.activeDialog.value === id)
// Atrás lo cierra aunque se esté guardando: la entrada del historial ya se fue y un diálogo que se
// queda después de Atrás deja el siguiente Atrás fuera de la página. El envío sigue y su resultado
// queda en el estado compartido (`useRentalAvailability`).
useOverlayHistory(open, { close: dismiss })
const validOffers = computed(() => props.offers.filter(offer => availability.key(offer)))
watch(
  () => props.offers,
  offers => availability.syncSummaries(offers),
  { immediate: true, deep: true }
)
const selected = computed(
  () =>
    validOffers.value.find(offer => availability.key(offer) === selectedKey.value) ||
    validOffers.value[0]
)
const ownState = computed(() => availability.own.value[selectedKey.value])
const saving = computed(() => !!availability.busy.value[selectedKey.value])
const selectedSummary = computed(
  () => availability.summaries.value[selectedKey.value] || selected.value?.availability
)
const summaryFor = (offer: DisplayAdvert) =>
  availability.summaries.value[availability.key(offer)] || offer.availability
const shownSummary = computed(() => availability.shownSummary(props.offers, props.summary))
const selectedUrl = computed(() => rentalSavedSafeUrl(selected.value?.url))
const number = (value: number) => new Intl.NumberFormat(locale.value).format(value)
const date = (value: string | null | undefined) => rentalDate(value, locale.value)
const sourceLabel = (offer: DisplayAdvert | undefined) =>
  offer ? RENTAL_SOURCE_LABEL[offer.source] : ''
const offerChoices = computed(() =>
  validOffers.value.map(offer => {
    const amount = typeof offer.price === 'number' ? offer.price : offer.price?.amount
    const currency =
      typeof offer.price === 'object' ? offer.price.currency : offer.currency || 'UYU'
    return {
      value: availability.key(offer),
      title: [
        sourceLabel(offer),
        offer.sellerName,
        amount ? rentalMoney(amount, currency, locale.value) : '',
      ]
        .filter(Boolean)
        .join(' · '),
    }
  })
)
const errorMessage = computed(
  () =>
    ({
      auth_required: 'account',
      account_required: 'account',
      report_changed: 'changed',
      too_many_requests: 'rateLimit',
      rate_limited: 'rateLimit',
      advert_unavailable: 'unavailable',
      not_found: 'unavailable',
    })[error.value] || 'failed'
)

function show(event: MouseEvent | KeyboardEvent) {
  // La opción del menú desaparece con él: el foco vuelve a los tres puntos. Por el DOM y no por un
  // `ref` en el botón, que los props del activador de VMenu pisan con el suyo.
  activator = props.menu
    ? (root.value?.querySelector('button') ?? null)
    : (event.currentTarget as HTMLElement | null)
  selectedKey.value = props.preferred ? availability.key(props.preferred) : selectedKey.value
  if (!validOffers.value.some(offer => availability.key(offer) === selectedKey.value))
    selectedKey.value = validOffers.value[0] ? availability.key(validOffers.value[0]) : ''
  feedback.value = ''
  error.value = ''
  availability.activeDialog.value = id
}
async function load() {
  if (!open.value || !selected.value) return
  const current = ++request
  loading.value = true
  error.value = ''
  try {
    await availability.inspect(selected.value)
  } catch (failure) {
    if (current === request) error.value = rentalAvailabilityErrorCode(failure)
  } finally {
    if (current === request) loading.value = false
  }
}
async function submit() {
  if (!selected.value || !ownState.value || saving.value) return
  error.value = ''
  try {
    const result = await availability.submit(selected.value, ownState.value.reported)
    if (result) feedback.value = result.reported ? 'sent' : 'removed'
  } catch (failure) {
    error.value = rentalAvailabilityErrorCode(failure)
  }
}
function close() {
  if (saving.value) return
  dismiss()
}
function dismiss() {
  request++
  availability.activeDialog.value = null
  nextTick(restoreFocus)
}
function restoreFocus() {
  if (activator?.isConnected) activator.focus({ preventScroll: true })
}
function signIn() {
  close()
  availability.auth.openDialog()
}
watch([open, selectedKey, () => availability.auth.user?.uid], () => {
  feedback.value = ''
  if (open.value) void load()
})
onBeforeUnmount(() => {
  request++
  if (open.value) availability.activeDialog.value = null
})
</script>

<style scoped>
.availability-report {
  min-width: 0;
}
.availability-report__summary {
  margin-top: 8px;
}
/* Keeps Vuetify's small-size padding (12px): the hover/focus box is the button's
   own border box, and zeroing the padding left the label — and the flag icon,
   which sits in a negative margin — on the box's edge. The 44px floor is the
   touch target; `size="small"` only sets the type step and the padding. */
.availability-report__trigger {
  min-height: 44px;
  max-width: 100%;
  margin-top: 4px;
  letter-spacing: 0;
}
.availability-report__trigger :deep(.v-btn__content) {
  white-space: normal;
  text-align: start;
}
/* La bandera va DETRÁS de la etiqueta. Adelante obligaba a elegir entre dos
   defectos: o el texto arrancaba 19 px adentro de la columna donde arrancan el
   anunciante y la última lectura, o se colgaba el icono en el margen y entonces
   la caja del botón invadía el aire de la tarjeta y el icono quedaba cortado
   contra el borde —las dos se probaron y las dos se ven mal—. Detrás, el
   retroceso normal de cu-btn-flush alcanza: la etiqueta cae en la columna, la
   bandera la sigue y nada sale del recorte, en mosaico y en compacto. */
.availability-dialog {
  display: flex;
  flex-direction: column;
  max-height: 100%;
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  border-radius: 12px;
  overflow: hidden;
}
.availability-dialog__body {
  min-height: 0;
  overflow-y: auto;
  padding: 20px;
}
.availability-dialog__body p {
  margin: 12px 0 0;
}
.availability-dialog__body p:first-child {
  margin-top: 0;
}
.availability-dialog__source {
  font-size: 0.875rem;
  font-weight: 700;
}
.availability-dialog__sources {
  margin: 12px 0 0;
  padding-left: 20px;
  font-size: 0.875rem;
}
.availability-dialog__title {
  overflow-wrap: anywhere;
}
.availability-dialog__body a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  color: rgb(var(--v-theme-link));
}
.availability-dialog__hint {
  font-size: 0.875rem;
  line-height: 1.5;
}
.availability-dialog__notice {
  font-weight: 700;
}
.availability-dialog__error p {
  color: var(--cu-error-ink);
}
.availability-dialog footer {
  display: flex;
  justify-content: flex-end;
  align-items: stretch;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.14);
}
.availability-dialog .v-btn {
  min-height: 44px;
}
.availability-dialog footer .v-btn {
  flex-shrink: 1;
  min-width: 0;
}
.availability-dialog footer :deep(.v-btn__content) {
  white-space: normal;
  text-align: center;
}
.availability-dialog :deep(input) {
  font-size: var(--cu-font-body);
}
@media (max-width: 599px) {
  .availability-dialog footer {
    padding: 8px 20px max(8px, env(safe-area-inset-bottom));
  }
}
</style>
