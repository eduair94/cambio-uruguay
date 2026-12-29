<!--
  «¿Hay otra mejor por esa plata?»: el modelo que se va a comprar, nuevo o usado, y cuánto piden. La
  respuesta sale de los avisos de hoy (`/api/computadoras/mejor`), de cualquier marca y modelo.

  Abre contestada desde el servidor con `initial`. Sin precio escrito usa el aviso más barato.
  Con `fixed` el modelo no se elige: es el de la página.
-->
<template>
  <div class="cu-surface better-box" data-testid="pc-better">
    <div class="better-box__form">
      <VAutocomplete
        v-if="!fixed"
        :model-value="key"
        :items="options"
        :custom-filter="matches"
        :label="`${pcCapital(piece.singular)} que mirás`"
        no-data-text="No hay avisos de ese modelo"
        prepend-inner-icon="mdi-magnify"
        variant="outlined"
        density="comfortable"
        hide-details
        auto-select-first
        class="better-box__model"
        data-testid="pc-better-model"
        @update:model-value="pickModel"
      />
      <VBtnToggle
        :model-value="condition"
        mandatory
        color="primary"
        class="cu-btn-grid"
        aria-label="Estado"
        data-testid="pc-better-state"
        @update:model-value="pickCondition"
      >
        <VBtn value="new">{{ piece.feminine ? 'Nueva' : 'Nuevo' }}</VBtn>
        <VBtn value="used">{{ piece.feminine ? 'Usada' : 'Usado' }}</VBtn>
      </VBtnToggle>
      <div class="better-box__price">
        <DecimalField
          v-model="amount"
          thousands
          label="Precio que te piden"
          :prefix="currency === 'USD' ? 'US$' : '$'"
          :hint="hint"
          persistent-hint
          persistent-placeholder
          :placeholder="placeholder"
          :error-messages="priceError"
          variant="outlined"
          density="comfortable"
          clearable
          data-testid="pc-better-price"
        />
        <VBtnToggle
          v-if="usdUyu"
          v-model="currency"
          mandatory
          color="primary"
          class="cu-btn-grid"
          aria-label="Moneda"
          data-testid="pc-better-currency"
        >
          <VBtn value="USD">US$</VBtn>
          <VBtn value="UYU">$</VBtn>
        </VBtnToggle>
      </div>
    </div>

    <LoadError v-if="failed" @retry="refresh()" />
    <div
      v-else
      class="better-box__answer"
      :class="[`has-${shown.length}`, { 'is-busy': busy, 'is-even': shown.length % 2 === 0 }]"
      :aria-busy="busy"
    >
      <div class="better-box__say">
        <p class="better-box__verdict" aria-live="polite" data-testid="pc-better-verdict">
          <VIcon :icon="verdict.icon" :color="verdict.color" size="24" aria-hidden="true" />
          <span>{{ verdict.text }}</span>
        </p>
        <template v-if="answer">
          <p v-if="answer.cheaper" class="better-box__line">
            Antes de pagar <b>{{ computerUsd(answer.base.priceUsd) }}</b
            >: hay <b translate="no">{{ answer.cheaper.label }}</b> por
            <b>{{ computerUsd(answer.cheaper.priceUsd) }}</b
            >.
            <NuxtLink v-if="cheaperLink" v-bind="cheaperLink">Ver ese aviso</NuxtLink>
          </p>
          <ul
            v-if="rows.length > 1"
            class="better-box__bars cu-list-reset"
            data-testid="pc-better-bars"
          >
            <li v-for="bar in rows" :key="bar.id" :class="{ 'is-base': bar.base }">
              <span class="better-box__bar-name">
                <b translate="no">{{ bar.name }}</b>
                <span>{{ bar.state }}</span>
                <span class="text-no-wrap">{{ computerUsd(bar.usd) }}</span>
              </span>
              <PcBar
                v-if="bars.length > 1"
                :value="bar.share"
                :max="barMax"
                :label="`${bar.share} %`"
                wide
              />
            </li>
          </ul>
          <p v-if="bars.length > 1" class="better-box__note">
            Cuánto rinde cada una si la que mirás es 100 %.
            <template v-if="piece.role === 'cpu'"
              >Mide el trabajo con todos los núcleos: en juegos la diferencia suele ser
              menor.</template
            >
          </p>
        </template>
      </div>
      <PcBetterPick v-for="pick in shown" :key="pick.offer.id" :pick="pick" @visit="visit(pick)" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { VAutocomplete } from 'vuetify/components'
import { computerMoney, computerUsd } from '~/utils/computadoras'
import { pcRatio, type PcBetterPick, type PcBetterResponse } from '~/utils/pcBetter'
import {
  pcCapital,
  pcModelMatches,
  pcNewWord,
  pcUsedWord,
  type PcExample,
  type PcModelRow,
  type PcPiece,
} from '~/utils/pcModels'
import { pcOfferTarget } from '~/utils/pcOffers'

const props = defineProps<{
  piece: PcPiece
  models: readonly PcModelRow[]
  initial: PcExample
  usdUyu: number | null
  fixed?: boolean
}>()
const localePath = useLocalePath()
const route = useRoute()
const track = useTrack()

const MAX_USD = 50_000
const key = ref(props.initial.key)
const condition = ref(props.initial.condition)
const amount = ref<number | null>(null)
const currency = ref<'USD' | 'UYU'>('USD')

const options = computed(() =>
  props.models.map(row => ({ title: row.name, value: row.key, label: row.label }))
)
// Contra el nombre con la marca: «nvidia 3060» también es una búsqueda.
const matches = (title: string, search: string, item?: { raw: { label: string } }) =>
  pcModelMatches(item?.raw.label ?? title, search)
const model = computed(() => props.models.find(row => row.key === key.value) ?? null)
const cheapest = computed(() => model.value?.[condition.value].fromUsd ?? null)

const typedUsd = computed(() => {
  if (amount.value === null) return null
  const usd = currency.value === 'USD' ? amount.value : amount.value / (props.usdUyu ?? 1)
  return Math.round(usd * 100) / 100
})
const priceError = computed(() =>
  typedUsd.value !== null && !(typedUsd.value >= 1 && typedUsd.value <= MAX_USD)
    ? 'Revisá el monto'
    : ''
)
const inCurrency = (usd: number) =>
  currency.value === 'USD'
    ? computerUsd(usd)
    : computerMoney(Math.round(usd * (props.usdUyu ?? 1)), 'UYU')
const hint = computed(() =>
  cheapest.value === null
    ? 'No hay un precio claro publicado hoy: escribí el tuyo'
    : 'Vacío, usa el aviso más barato de hoy'
)
const placeholder = computed(() =>
  cheapest.value === null ? '' : inCurrency(cheapest.value).replace(/^\D+/, '')
)

/** Lo último que se preguntó: el precio espera a que se termine de escribir. */
const asked = shallowRef({ key: key.value, condition: condition.value, usd: null as number | null })
// La dirección va en la clave: la lista y la página de un modelo pueden abrir con la misma pieza, y con
// una clave compartida la segunda se queda con las preguntas de la primera, que ya no está.
const { data, pending, error, refresh } = await useAsyncData(
  `pc-mejor-${route.path}-${props.initial.key}`,
  (_nuxt, { signal }) =>
    $fetch<PcBetterResponse>('/api/computadoras/mejor', {
      query: {
        modelo: asked.value.key,
        estado: asked.value.condition === 'used' ? 'usado' : 'nuevo',
        precio: asked.value.usd ?? undefined,
      },
      signal,
    }),
  { watch: [asked] }
)
let timer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(timer))
function ask() {
  clearTimeout(timer)
  if (priceError.value) return
  const next = { key: key.value, condition: condition.value, usd: typedUsd.value }
  const last = asked.value
  if (next.key !== last.key || next.condition !== last.condition || next.usd !== last.usd)
    asked.value = next
}
watch(typedUsd, () => {
  clearTimeout(timer)
  timer = setTimeout(ask, 400)
})
function pickModel(next: string | null) {
  if (!next || next === key.value) return
  key.value = next
  // El precio era de la otra.
  amount.value = null
  if (model.value && model.value[condition.value].fromUsd === null) {
    const other = condition.value === 'new' ? 'used' : 'new'
    if (model.value[other].fromUsd !== null) condition.value = other
  }
  track('pc_better_model', { content_path: route.path, model: next })
  ask()
}
function pickCondition(next: 'new' | 'used') {
  if (next === condition.value) return
  condition.value = next
  ask()
}
const visit = (pick: PcBetterPick) =>
  track('pc_better_visit', { content_path: route.path, model: pick.offer.slug, reason: pick.tag })

const busy = computed(() => pending.value)
const failed = computed(() => !!error.value || (!!data.value && data.value.status !== 'ok'))
const answer = computed(() => data.value?.answer ?? null)
const cheaperLink = computed(() => {
  if (!answer.value?.cheaper) return null
  const { to, href } = pcOfferTarget(answer.value.cheaper)
  if (to) return { to: localePath(to), class: 'cu-link' }
  return href && { to: href, class: 'cu-link', target: '_blank', rel: 'nofollow noopener' }
})
const shown = computed(() => {
  const view = answer.value
  return view ? [...view.picks, ...view.used, ...(view.stretch ? [view.stretch] : [])] : []
})

const YES = { icon: 'mdi-swap-horizontal-circle', color: 'success' }
const NO = { icon: 'mdi-check-circle', color: 'primary' }
const verdict = computed(() => {
  const view = answer.value
  if (!view)
    return {
      icon: 'mdi-information-outline',
      color: undefined,
      text: 'Escribí cuánto te piden y buscamos otra mejor por esa plata.',
    }
  const first = view.picks[0]?.gain
  if (first?.kind === 'new')
    return {
      ...YES,
      text: first.exact
        ? 'Sí: por esa plata se consigue lo mismo sin uso'
        : 'Sí: por esa plata hay otra del mismo tipo y capacidad, sin uso',
    }
  if (view.picks.length)
    return first!.kind === 'same'
      ? { ...YES, text: 'Hay algo que rinde parecido y cuesta menos' }
      : { ...YES, text: 'Sí, hay algo mejor por esa plata' }
  if (view.used.length)
    return { ...YES, text: 'Sin uso no hay nada mejor por esa plata. Con uso, sí' }
  return {
    ...NO,
    text: view.stretch
      ? 'No hay nada mejor por esa plata, pero sí con un poco más'
      : 'No encontramos nada mejor por esa plata',
  }
})

const stateWord = (state: 'new' | 'used') =>
  pcCapital(state === 'new' ? pcNewWord(props.piece, 1) : pcUsedWord(props.piece, 1))
const rowsOf = (picks: readonly PcBetterPick[]) => {
  const base = answer.value?.base
  if (!base) return []
  const own = { name: base.name, state: stateWord(base.condition), usd: base.priceUsd, share: 100 }
  return [
    { id: 'base', base: true, ...own },
    ...picks.map(({ offer, name }) => ({
      id: offer.id,
      base: false,
      name,
      state: stateWord(offer.condition),
      usd: offer.priceUsd,
      share: offer.score && base.score ? Math.round(pcRatio(offer.score, base.score) * 20) * 5 : 0,
    })),
  ]
}
/** El rendimiento contra la que se mira; una diferencia enorme no se dibuja, la dice el texto. */
const bars = computed(() =>
  answer.value?.base.score
    ? rowsOf(
        shown.value.filter(pick => pick.offer.score && !['much', 'new'].includes(pick.gain.kind))
      )
    : []
)
/** Sin rendimiento que dibujar (una memoria, una fuente) se comparan los precios. */
const rows = computed(() => (bars.value.length > 1 ? bars.value : rowsOf(shown.value)))
const barMax = computed(() => Math.max(...bars.value.map(bar => bar.share)))
</script>

<style scoped>
.better-box {
  display: grid;
  gap: var(--cu-space-4);
  padding: var(--cu-space-4);
  /* Las columnas miran el ancho de la caja: con la columna de anuncios la pantalla engaña. */
  container-type: inline-size;
}
.better-box__form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-3);
}
.better-box__price {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 7rem;
  gap: var(--cu-space-2);
  align-items: start;
}
/* Dos opciones cortas: siempre una al lado de la otra. */
.better-box__form .cu-btn-grid {
  --cu-btn-grid-min: 3rem;
}
@media (min-width: 960px) {
  .better-box {
    padding: var(--cu-space-5);
  }
  .better-box__form {
    grid-template-columns: minmax(0, 1.2fr) 13rem minmax(0, 1fr);
    align-items: start;
  }
}
/* La comparación es la primera celda y cada opción, una más. Con un número par de opciones va arriba, a
   todo el ancho, para que ninguna fila quede a medio llenar. */
.better-box__answer,
.better-box__say {
  display: grid;
  gap: var(--cu-space-4);
  align-content: start;
}
.better-box__answer {
  transition: opacity 0.15s ease-out;
}
.better-box__answer.is-busy {
  opacity: 0.55;
}
.better-box__verdict,
.better-box__line,
.better-box__note {
  margin: 0;
}
.better-box__verdict {
  display: flex;
  gap: var(--cu-space-2);
  align-items: flex-start;
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.3;
}
.better-box__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.better-box__bars {
  display: grid;
  gap: var(--cu-space-3);
}
.better-box__bars > li {
  display: grid;
  gap: var(--cu-space-1);
}
.better-box__bar-name {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--cu-space-2);
  font-size: var(--cu-font-list);
}
.better-box__bars :deep(.pc-bar__fill) {
  background: rgb(var(--v-theme-success));
}
.better-box__bars > .is-base :deep(.pc-bar__fill) {
  background: rgba(var(--v-theme-on-surface), 0.45);
}
@container (min-width: 700px) {
  .better-box__answer {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--cu-space-5);
  }
  .better-box__answer.is-even > .better-box__say {
    grid-column: 1 / -1;
  }
}
@container (min-width: 1040px) {
  .better-box__answer.has-2 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .better-box__answer.has-2 > .better-box__say {
    grid-column: auto;
  }
}
</style>
