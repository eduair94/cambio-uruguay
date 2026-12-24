<!--
  «Cambiar» una pieza del armador: las ofertas de hoy de esa pieza, ya sin las que no entran con el
  resto. Elegir una la pone en el armado; «Ya la tengo» la marca como propia.
-->
<template>
  <VDialog
    v-model="open"
    max-width="640"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="pc-picker"
    @after-leave="restoreFocus"
  >
    <VCard>
      <DialogHeader
        :title="t('pcParts.choose', { part: t(`pcParts.${role}`) })"
        :title-id="titleId"
        close-label="Cerrar"
        @close="open = false"
      />
      <div class="pc-picker__tools">
        <VTextField
          v-model="search"
          label="Buscar modelo"
          placeholder="Ej. RTX 3060"
          density="comfortable"
          variant="outlined"
          hide-details
          clearable
          prepend-inner-icon="mdi-magnify"
        />
        <div class="pc-picker__row">
          <VSelect
            v-model="state"
            :items="STATES"
            label="Estado"
            density="comfortable"
            variant="outlined"
            hide-details
          />
          <VSelect
            v-model="sort"
            :items="sortItems"
            label="Ordenar"
            density="comfortable"
            variant="outlined"
            hide-details
          />
        </div>
        <VSwitch
          v-if="around.length"
          v-model="onlyFits"
          label="Sólo lo que entra con tus otras piezas"
          color="primary"
          density="compact"
          hide-details
        />
      </div>
      <VCardText class="pc-picker__body">
        <LoadError v-if="failed" @retry="load(1)" />
        <LoadingState
          v-else-if="loading && !items.length"
          label="Buscando ofertas…"
          variant="skeleton"
        />
        <p v-else-if="!items.length" class="cu-note">
          No hay ofertas así hoy. Probá con otra palabra{{
            around.length && onlyFits
              ? ' o mirá también las que no entran con tus otras piezas'
              : ''
          }}.
        </p>
        <template v-else>
          <p class="text-body-2 text-medium-emphasis mt-0 mb-3" aria-live="polite">
            {{ total.toLocaleString('es-UY') }} {{ total === 1 ? 'oferta' : 'ofertas' }}
          </p>
          <ul class="cu-list-reset pc-picker__list">
            <li v-for="offer in items" :key="offer.id" class="cu-surface pc-picker__item">
              <PcOfferSummary :offer="offer">
                <p v-if="difference(offer)" class="pc-picker__diff">{{ difference(offer) }}</p>
                <template #actions>
                  <VBtn
                    size="small"
                    variant="flat"
                    color="primary"
                    :disabled="offer.id === current?.id"
                    @click="choose(offer)"
                  >
                    {{ offer.id === current?.id ? 'Es la elegida' : 'Elegir' }}
                  </VBtn>
                  <VBtn size="small" variant="text" @click="own(offer)">Ya la tengo</VBtn>
                </template>
              </PcOfferSummary>
            </li>
          </ul>
          <VBtn
            v-if="items.length < total"
            block
            variant="tonal"
            class="mt-4"
            :loading="loading"
            @click="load(page + 1)"
          >
            Ver más
          </VBtn>
        </template>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { computerUsd } from '~/utils/computadoras'
import type { PcOffer, PcRole } from '~/utils/pcBuilder'
import {
  PC_OFFER_SORT_ITEMS,
  pcOffersParams,
  pcOffersQuery,
  type PcOfferSort,
  type PcOffersResponse,
} from '~/utils/pcOffers'

const props = defineProps<{
  role: PcRole
  /** La que está puesta hoy, para decir cuánto más o menos sale cada una. */
  current: PcOffer | null
  /** Las ofertas de las demás piezas: contra ellas se mira si entra. */
  around: readonly string[]
}>()
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ choose: [offer: PcOffer]; own: [slug: string] }>()

useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)
const titleId = useId()
const { t } = useI18n()

const STATES = [
  { title: 'Nuevo y usado', value: '' },
  { title: 'Nuevo', value: 'nuevo' },
  { title: 'Usado', value: 'usado' },
]
/** El rendimiento sólo lo tienen procesadores y placas. */
const scored = computed(() => props.role === 'cpu' || props.role === 'gpu')
const sortItems = computed(() =>
  PC_OFFER_SORT_ITEMS.filter(
    item => scored.value || (item.value !== 'rendimiento' && item.value !== 'relacion')
  )
)

const search = ref<string | null>('')
const state = ref('')
const sort = ref<PcOfferSort>('oferta')
const onlyFits = ref(true)
const items = ref<PcOffer[]>([])
const total = ref(0)
const page = ref(1)
const loading = ref(false)
const failed = ref(false)

let request: AbortController | null = null
async function load(next: number) {
  request?.abort()
  const own = (request = new AbortController())
  loading.value = true
  failed.value = false
  if (next === 1) items.value = []
  try {
    const answer = await $fetch<PcOffersResponse>('/api/computadoras/ofertas', {
      query: {
        ...pcOffersParams(
          pcOffersQuery({
            pieza: props.role,
            q: search.value ?? '',
            estado: state.value,
            orden: sort.value,
            pagina: next,
          })
        ),
        ...(onlyFits.value && props.around.length ? { para: props.around.join(',') } : {}),
      },
      signal: own.signal,
    })
    if (own.signal.aborted) return
    failed.value = answer.status !== 'ok'
    items.value = next === 1 ? answer.items : [...items.value, ...answer.items]
    total.value = answer.total
    page.value = next
  } catch {
    if (!own.signal.aborted) failed.value = true
  } finally {
    if (request === own) loading.value = false
  }
}

let typing: ReturnType<typeof setTimeout> | undefined
watch(open, isOpen => {
  if (!isOpen) return
  search.value = ''
  state.value = ''
  onlyFits.value = true
  sort.value = 'oferta'
  void load(1)
})
watch([state, sort, onlyFits], () => open.value && load(1))
watch(search, () => {
  clearTimeout(typing)
  if (open.value) typing = setTimeout(() => load(1), 300)
})
onBeforeUnmount(() => {
  clearTimeout(typing)
  request?.abort()
})

function difference(offer: PcOffer): string {
  if (!props.current || offer.id === props.current.id) return ''
  const usd = Math.round(offer.priceUsd - props.current.priceUsd)
  if (!usd) return 'Sale lo mismo que la elegida'
  return `${computerUsd(Math.abs(usd))} ${usd > 0 ? 'más' : 'menos'} que la elegida`
}
function choose(offer: PcOffer) {
  open.value = false
  emit('choose', offer)
}
function own(offer: PcOffer) {
  open.value = false
  emit('own', offer.slug)
}
</script>

<style scoped>
.pc-picker__tools {
  display: grid;
  gap: var(--cu-space-3);
  padding: var(--cu-space-4) 20px var(--cu-space-2);
}
.pc-picker__row {
  display: grid;
  gap: var(--cu-space-3);
}
@media (min-width: 600px) {
  .pc-picker__row {
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  }
}
.pc-picker__list {
  display: grid;
  gap: var(--cu-space-3);
}
.pc-picker__item {
  padding: var(--cu-space-3);
}
.pc-picker__diff {
  margin: 0;
  font-size: var(--cu-font-list);
  font-weight: 600;
}
</style>
