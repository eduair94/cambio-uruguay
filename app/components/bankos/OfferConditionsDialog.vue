<!--
  «Condiciones y bases» de una marca de /descuentos-con-tarjeta-uruguay.

  La lista muestra el número; acá va lo que lo condiciona: a qué tarjetas alcanza cada oferta, qué
  días, hasta cuándo, en qué locales, el tope y las bases del banco. Se pide recién al abrir
  (GET /api/bankos/offers/<marca>): hay marcas con ocho párrafos por oferta y casi nadie los lee.

  Cada fuente va por separado y con su nombre. Lo de Bankos es su frase; lo de Tengui son ofertas
  por producto. Si las dos dicen cosas distintas se ven las dos, tal cual: no se arbitra.
-->
<template>
  <VDialog
    :model-value="modelValue"
    max-width="640"
    scrollable
    :close-on-back="false"
    :aria-labelledby="headingId"
    @update:model-value="emit('update:modelValue', $event)"
    @after-enter="heading?.focus({ preventScroll: true })"
    @after-leave="restoreFocus"
  >
    <VCard>
      <DialogHeader
        ref="heading"
        :title="brandName ? `Condiciones: ${brandName}` : 'Condiciones y bases'"
        :title-id="headingId"
        close-label="Cerrar"
        @close="emit('update:modelValue', false)"
      />
      <VCardText class="offer-conditions">
        <LoadingState
          v-if="pending"
          variant="skeleton"
          type="list-item-three-line@3"
          label="Cargando condiciones"
        />
        <VAlert v-else-if="failed" type="warning">
          No pudimos traer las condiciones de este comercio. Probá de nuevo en un rato.
        </VAlert>
        <template v-else-if="detail">
          <p v-if="brandOnly" class="mb-4">
            Este comercio no tiene un local ubicado en el mapa: puede vender sólo por internet o la
            fuente no publica su dirección. El beneficio es de la marca.
          </p>
          <VAlert v-if="!visibleIssuers.length" type="info">
            No hay condiciones publicadas para tus tarjetas en este comercio.
          </VAlert>
          <section
            v-for="issuer in visibleIssuers"
            :key="issuer.bankId"
            class="offer-conditions__issuer"
          >
            <h3 class="text-subtitle-1 font-weight-bold mb-2">{{ issuer.bankName }}</h3>

            <!-- Las dos fuentes se muestran tal cual; si no dicen lo mismo, se avisa arriba. -->
            <VAlert
              v-if="conflictsOf(issuer).length"
              type="warning"
              variant="tonal"
              density="compact"
              class="mb-3"
              data-testid="source-conflict"
            >
              <p class="mb-1">
                <strong>Las fuentes no coinciden.</strong> La lista muestra el mayor; confirmalo con
                el comercio o el banco antes de pagar.
              </p>
              <ul class="offer-conditions__list">
                <li v-for="line in conflictsOf(issuer)" :key="line">{{ line }}.</li>
              </ul>
            </VAlert>

            <!-- Un enlace a las bases, una vez: las ofertas de una campaña comparten la página y
                 repetirlo en cada una eran cinco «Ver bases» iguales seguidos. -->
            <p v-if="sharedTermsUrl(issuer)" class="text-body-2 mb-3">
              <a
                class="cu-link"
                :href="sharedTermsUrl(issuer)!"
                target="_blank"
                rel="noopener nofollow"
                data-cta="bankos-offer-terms"
                >Ver las bases en el sitio de {{ issuer.bankName }}</a
              >
            </p>

            <div v-if="issuer.bankos" class="offer-conditions__offer">
              <p v-if="issuer.bankos.credit" class="mb-1">
                <strong>Crédito:</strong> {{ issuer.bankos.credit }}
              </p>
              <p v-if="issuer.bankos.debit" class="mb-1">
                <strong>Débito:</strong> {{ issuer.bankos.debit }}
              </p>
              <p v-if="bankosDays(issuer)" class="mb-1">
                <VIcon size="x-small" class="mr-1">mdi-calendar-clock</VIcon
                >{{ bankosDays(issuer) }}
              </p>
              <p class="text-caption text-medium-emphasis mb-0">
                Fuente: Bankos{{ readOn(detail.sources.bankos.generatedAt) }}
              </p>
            </div>

            <!-- Las bases que valen para todas las ofertas de este emisor, una sola vez. -->
            <div v-if="conditionsOf(issuer).shared.length" class="offer-conditions__offer">
              <p class="mb-1">
                <strong>Bases de la campaña de {{ issuer.bankName }}</strong>
              </p>
              <p class="text-caption text-medium-emphasis mb-1">
                Valen para todas sus ofertas y son las mismas para cada comercio de la campaña:
                pueden nombrar otros locales.
              </p>
              <ul class="offer-conditions__list">
                <li v-for="condition in conditionsOf(issuer).shared" :key="condition">
                  {{ condition }}
                </li>
              </ul>
            </div>

            <div
              v-for="offer in issuer.offers"
              :key="offer.id"
              class="offer-conditions__offer"
              :class="{ 'offer-conditions__offer--mine': offer.id === highlightOfferId }"
            >
              <p class="mb-1">
                <strong class="offer-conditions__pct">{{
                  offerHeadline(offer) || 'Beneficio'
                }}</strong>
                <span v-if="offer.cardLabel"> con {{ offer.cardLabel }}</span>
              </p>
              <p v-if="offer.text" class="mb-1">{{ offer.text }}</p>
              <p v-if="headlineMismatch(offer)" class="mb-1 offer-conditions__mismatch">
                <VIcon size="x-small" class="mr-1">mdi-alert-outline</VIcon
                >{{ headlineMismatch(offer) }}
              </p>
              <ul class="offer-conditions__facts">
                <li>{{ offerKindLabel(offer.kind) }}</li>
                <li>
                  <VIcon size="x-small" class="mr-1">mdi-calendar-clock</VIcon
                  >{{ capitalize(offerDaysLabel(offer)) }}
                </li>
                <li v-if="validityLabel(offer, today)">
                  <VIcon size="x-small" class="mr-1">mdi-calendar-end</VIcon
                  >{{ validityLabel(offer, today) }}
                </li>
                <li v-if="offer.branchScope">
                  <VIcon size="x-small" class="mr-1">mdi-map-marker-outline</VIcon>Sólo en:
                  {{ offer.branchScope
                  }}<template v-if="!offer.scopeResolved">
                    (no pudimos ubicar ese local en el mapa)</template
                  >
                </li>
              </ul>
              <ul v-if="ownConditions(issuer, offer.id).length" class="offer-conditions__list">
                <li v-for="condition in ownConditions(issuer, offer.id)" :key="condition">
                  {{ condition }}
                </li>
              </ul>
              <p class="text-caption text-medium-emphasis mb-0">
                Fuente: Tengui{{ readOn(detail.sources.kingui.generatedAt) }}
                <template v-if="offer.termsUrl && offer.termsUrl !== sharedTermsUrl(issuer)">
                  ·
                  <a
                    class="cu-link"
                    :href="offer.termsUrl"
                    target="_blank"
                    rel="noopener nofollow"
                    data-cta="bankos-offer-terms"
                    >Ver bases en el sitio de {{ issuer.bankName }}</a
                  >
                </template>
              </p>
            </div>
          </section>

          <p class="text-caption text-medium-emphasis mt-4 mb-0">
            Los beneficios los definen el banco y el comercio y pueden cambiar sin aviso. Antes de
            pagar, confirmalo en el local.
          </p>
        </template>

        <section v-if="detail" class="offer-conditions__report mt-4">
          <VBtn
            v-if="!reporting && !reported"
            variant="outlined"
            size="small"
            class="text-none"
            prepend-icon="mdi-flag-outline"
            data-cta="bankos-offer-report-open"
            @click="reporting = true"
          >
            Reportar un error
          </VBtn>
          <VAlert v-if="reported" type="success">
            Gracias. Lo revisamos contra la fuente y lo corregimos si corresponde.
          </VAlert>
          <form v-if="reporting && !reported" novalidate @submit.prevent="sendReport">
            <VTextarea
              v-model="note"
              label="¿Qué está mal?"
              name="descuento-error"
              :hint="
                noteTooShort
                  ? 'Contanos un poco más: al menos 3 letras.'
                  : 'Por ejemplo: el descuento ya no existe, es otro porcentaje o el local cerró.'
              "
              persistent-hint
              rows="3"
              auto-grow
              variant="outlined"
              autofocus
              counter="600"
              :maxlength="600"
              :error-messages="reportError"
            />
            <div class="cu-actions mt-3">
              <VBtn
                type="submit"
                color="primary"
                class="text-none"
                :loading="sending"
                :disabled="note.trim().length < NOTE_MIN"
                data-cta="bankos-offer-report-send"
              >
                Enviar
              </VBtn>
              <VBtn variant="text" class="text-none" :disabled="sending" @click="reporting = false">
                Cancelar
              </VBtn>
            </div>
          </form>
        </section>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { dayRestrictionLabel } from '~/utils/bankos'
import { percentagesIn, sourceConflictLabel, sourceConflicts } from '~/utils/bankosSourceConflict'
import {
  offerDaysLabel,
  offerHeadline,
  offerKindLabel,
  offerReportMessage,
  splitSharedConditions,
  validityLabel,
  readDay,
  type BrandOfferDetail,
  type BrandOffersIssuer,
  type BrandOffersResponse,
} from '~/utils/discountOffers'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    brandId: string
    brandName: string
    /** Los emisores de las tarjetas del visitante: sólo esos se muestran. Vacío = todos. */
    bankIds?: string[]
    /** La oferta que dio el número de la fila, para marcarla. */
    highlightOfferId?: string
    /** La marca no tiene local en el mapa. */
    brandOnly?: boolean
    /** El día de hoy en Uruguay (AAAA-MM-DD). */
    today: string
  }>(),
  { bankIds: () => [], highlightOfferId: '', brandOnly: false }
)
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
// Atrás (botón o gesto del celular) cierra las condiciones: medido el 20/12/2026, sacaba de la página.
useOverlayHistory(() => props.modelValue, { close: () => emit('update:modelValue', false) })
// Cerrar (Escape, la cruz, Atrás) devuelve el foco al botón «Condiciones» de la fila: lo abre la
// página por v-model y Vuetify no sabe a dónde volver, así que el teclado caía al principio.
const restoreFocus = useReturnFocus(computed(() => props.modelValue))

const headingId = useId()
const heading = ref<{ focus: (options?: FocusOptions) => void } | null>(null)

const detail = ref<BrandOffersResponse | null>(null)
const pending = ref(false)
const failed = ref(false)

const reporting = ref(false)
const reported = ref(false)
const sending = ref(false)
const note = ref('')
const reportError = ref('')
const feedback = useSiteFeedback()

async function load() {
  pending.value = true
  failed.value = false
  detail.value = null
  try {
    detail.value = await $fetch<BrandOffersResponse>(
      `/api/bankos/offers/${encodeURIComponent(props.brandId)}`
    )
  } catch {
    failed.value = true
  } finally {
    pending.value = false
  }
}

watch(
  () => [props.modelValue, props.brandId] as const,
  ([open, brandId]) => {
    if (!open || !brandId) return
    reporting.value = false
    reported.value = false
    note.value = ''
    reportError.value = ''
    void load()
  },
  { immediate: true }
)

const visibleIssuers = computed<BrandOffersIssuer[]>(() => {
  const issuers = detail.value?.issuers ?? []
  const mine = props.bankIds.length
    ? issuers.filter(issuer => props.bankIds.includes(issuer.bankId))
    : issuers
  return mine.filter(issuer => issuer.bankos || issuer.offers.length)
})

const splitByIssuer = computed(
  () =>
    new Map(
      visibleIssuers.value.map(issuer => [issuer.bankId, splitSharedConditions(issuer.offers)])
    )
)
function conditionsOf(issuer: BrandOffersIssuer) {
  return splitByIssuer.value.get(issuer.bankId) ?? { shared: [], own: {} }
}
function ownConditions(issuer: BrandOffersIssuer, offerId: string): string[] {
  return conditionsOf(issuer).own[offerId] ?? []
}

const conflictsByIssuer = computed(
  () =>
    new Map(
      visibleIssuers.value.map(issuer => [
        issuer.bankId,
        sourceConflicts(issuer, props.today).map(sourceConflictLabel),
      ])
    )
)
function conflictsOf(issuer: BrandOffersIssuer): string[] {
  return conflictsByIssuer.value.get(issuer.bankId) ?? []
}
/**
 * El titular de la campaña con otro porcentaje que el de la fila («25% menos en restaurantes»
 * sobre la oferta de 20 % con Platinum): es el máximo de la campaña, no un error de la fila.
 */
function headlineMismatch(offer: BrandOfferDetail): string {
  if (offer.percentage == null) return ''
  const inText = percentagesIn(offer.text)
  if (!inText.length || inText.includes(offer.percentage)) return ''
  return `El titular es el de toda la campaña; con estas tarjetas el descuento es ${String(offer.percentage).replace('.', ',')} %.`
}

function bankosDays(issuer: BrandOffersIssuer): string {
  return capitalize(dayRestrictionLabel(issuer.bankos?.days))
}
function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : ''
}
/** « (leído el 19 de diciembre)», o '' si la fuente no tiene fecha. */
function readOn(iso: string | null | undefined): string {
  const day = readDay(iso, props.today)
  return day ? ` (leído el ${day})` : ''
}

/** Lo mínimo que se manda: con menos, el aviso no le dice nada a quien lo revisa. */
const NOTE_MIN = 3
/**
 * Escribió algo pero no alcanza: se dice por qué «Enviar» sigue gris. Va en el `hint` y no en
 * `messages`: con `persistent-hint`, Vuetify muestra el hint y esconde los mensajes.
 */
const noteTooShort = computed(() => {
  const length = note.value.trim().length
  return length > 0 && length < NOTE_MIN
})
/** La página de bases que comparten TODAS las ofertas del emisor que la traen, o null. */
function sharedTermsUrl(issuer: BrandOffersIssuer): string | null {
  const urls = new Set(issuer.offers.map(offer => offer.termsUrl).filter(Boolean))
  const withUrl = issuer.offers.filter(offer => offer.termsUrl).length
  return urls.size === 1 && withUrl > 1 ? ([...urls][0] as string) : null
}

async function sendReport() {
  if (sending.value) return
  sending.value = true
  reportError.value = ''
  try {
    const highlighted = visibleIssuers.value.find(issuer =>
      issuer.offers.some(offer => offer.id === props.highlightOfferId)
    )
    await feedback.submit({
      kind: 'bug',
      message: offerReportMessage({
        brandName: props.brandName,
        brandId: props.brandId,
        bankName:
          highlighted?.bankName ?? visibleIssuers.value.map(issuer => issuer.bankName).join(', '),
        offerId: props.highlightOfferId || undefined,
        note: note.value,
      }),
    })
    reported.value = true
    reporting.value = false
  } catch {
    reportError.value = 'No se pudo enviar. Probá de nuevo en un rato.'
  } finally {
    sending.value = false
  }
}
</script>

<style scoped>
.offer-conditions__issuer + .offer-conditions__issuer {
  margin-top: 20px;
}
.offer-conditions__offer {
  padding: 12px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
}
.offer-conditions__offer + .offer-conditions__offer {
  margin-top: 8px;
}
.offer-conditions__offer--mine {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.06);
}
.offer-conditions__pct {
  font-variant-numeric: tabular-nums;
}
.offer-conditions__facts,
.offer-conditions__list {
  margin: 0 0 8px;
  padding-left: 0;
  list-style: none;
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}
.offer-conditions__list {
  padding-left: 18px;
  list-style: disc;
}
.offer-conditions__list li + li,
.offer-conditions__facts li + li {
  margin-top: 2px;
}
.offer-conditions__mismatch {
  font-size: 0.875rem;
  color: color-mix(in srgb, rgb(var(--v-theme-warning)) 55%, rgb(var(--v-theme-on-surface)));
}
</style>
