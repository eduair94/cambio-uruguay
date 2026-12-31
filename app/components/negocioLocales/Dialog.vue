<!--
  Las cuentas de un local publicado: qué hay alrededor, qué comida cerraría mejor y, para la elegida, la misma cuenta de
  /donde-abrir-un-negocio-uruguay con el precio y el tamaño de ese local.
-->
<template>
  <VDialog
    :model-value="open"
    max-width="1000"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="local-dialog"
    @update:model-value="value => value !== open && (open = value)"
    @after-enter="header?.focus({ preventScroll: true })"
  >
    <VCard>
      <DialogHeader
        ref="header"
        :title="premise.title"
        :title-id="titleId"
        icon="mdi-storefront-outline"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText class="lc-dialog">
        <div class="lc-dialog__top">
          <div v-if="premise.image" class="lc-dialog__photo">
            <DirectoryCardImage :src="premise.image" alt="" icon="mdi-storefront-outline" />
          </div>
          <div class="lc-dialog__facts">
            <p>
              <strong class="lc-dialog__price cu-num">{{ premisePrice(premise) }}</strong>
              <span v-if="premise.op === 'alquiler'"> por mes</span>
            </p>
            <p>
              <span>{{ formatCount(premise.m2) }} m²</span> ·
              <span translate="no">{{ premise.zoneName }}, {{ premise.department }}</span>
            </p>
            <BulletList>
              <li v-for="fact in premiseFacts(premise, true)" :key="fact.text">{{ fact.text }}</li>
            </BulletList>
            <VBtn
              :to="premise.key ? localePath(`/alquileres/${premise.key}`) : undefined"
              :href="premise.key ? undefined : premise.url"
              :target="premise.key ? undefined : '_blank'"
              :rel="premise.key ? undefined : 'nofollow noopener'"
              variant="outlined"
              color="primary"
              append-icon="mdi-arrow-right"
            >
              Ver el aviso
            </VBtn>
          </div>
        </div>

        <LoadError v-if="failed" @retry="load()" />
        <LoadingState
          v-else-if="!data"
          label="Haciendo las cuentas"
          variant="skeleton"
          type="table-tbody, article"
        />
        <template v-else>
          <section>
            <h3 class="cu-block-title mb-3">Qué se puede abrir acá</h3>
            <FactTable :headers="HEADERS" :items="rows" caption="Cada tipo de comida en este local">
              <template #item.kind="{ item }">
                <VBtn
                  :variant="item.rubro === data.economia.rubro ? 'flat' : 'tonal'"
                  color="primary"
                  size="small"
                  :aria-pressed="item.rubro === data.economia.rubro"
                  @click="choose(item.rubro)"
                >
                  {{ item.kind }}
                </VBtn>
              </template>
            </FactTable>
            <p class="cu-note mt-2">
              Tocá uno para ver sus cuentas. Entran sólo los que usan locales de este tamaño.
            </p>
          </section>
          <section :aria-busy="pending">
            <h3 class="cu-block-title mb-1">{{ rubroOfKey(data.economia.rubro).title }}</h3>
            <p class="mb-4">{{ data.economia.format }}.</p>
            <NegocioNichosCase
              :economia="data.economia"
              :zone="data.zone"
              :cell="data.cell"
              :prices="{ prices: data.prices, usdUyu: data.usdUyu }"
              :start="data.start"
              :asked-usd="premise.op === 'venta' ? premise.price : undefined"
            />
          </section>
        </template>
      </VCardText>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { formatCount } from '~/utils/apiKeys'
import {
  type PremiseCard,
  type PremiseDetail,
  premiseFacts,
  premisePrice,
} from '~/utils/negocioLocales'
import { monthsText, roughDollars, roughPesos, rubroOfKey } from '~/utils/negocioNichos'

const props = defineProps<{ premise: PremiseCard; rubro: string }>()
const open = defineModel<boolean>('open', { default: false })
useOverlayHistory(open)
const localePath = useLocalePath()
const titleId = useId()
const header = ref<{ focus: (options?: FocusOptions) => void } | null>(null)

const kind = ref(props.rubro)
const data = shallowRef<PremiseDetail | null>(null)
const pending = ref(false)
const failed = ref(false)
let turn = 0
async function load() {
  const mine = ++turn
  pending.value = true
  failed.value = false
  try {
    const found = await $fetch<PremiseDetail>(`/api/negocio-locales/local/${props.premise.id}`, {
      query: { tipo: kind.value },
    })
    if (mine === turn) data.value = found
  } catch {
    if (mine === turn) failed.value = true
  } finally {
    if (mine === turn) pending.value = false
  }
}
watch(
  () => [props.premise.id, props.rubro],
  () => {
    // Al abrir otro local no se ve ni un momento el anterior. Al cambiar de tipo, la tabla se queda.
    data.value = null
    kind.value = props.rubro
    load()
  },
  { immediate: true }
)
function choose(rubro: string) {
  kind.value = rubro
  load()
}

const HEADERS = [
  { key: 'kind', title: 'Tipo' },
  { key: 'chance', title: 'Cubren los costos, de 100', align: 'end' as const },
  { key: 'takes', title: 'Queda por mes', align: 'end' as const },
  { key: 'total', title: 'Hay que poner', align: 'end' as const },
  { key: 'payback', title: 'Se recupera en', align: 'end' as const },
  { key: 'rivals', title: 'Ya hay a 800 m', align: 'end' as const },
]
const rows = computed(() =>
  (data.value?.premise.options ?? []).map(option => ({
    rubro: option.rubro,
    kind: rubroOfKey(option.rubro).title,
    chance: formatCount(option.chance),
    takes: roughPesos(option.takesUyu),
    total: roughDollars(option.totalUsd),
    payback: option.paybackMonths === null ? 'No se recupera' : monthsText(option.paybackMonths),
    rivals: formatCount(option.rivals),
  }))
)
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.lc-dialog) :where(p, h3) {
    margin: 0;
  }
}
.lc-dialog,
.lc-dialog__facts {
  display: grid;
  gap: var(--cu-space-6);
}
.lc-dialog__facts {
  gap: var(--cu-space-3);
  align-content: start;
  justify-items: start;
}
.lc-dialog__top {
  display: grid;
  gap: var(--cu-space-4);
}
.lc-dialog__photo {
  overflow: hidden;
  aspect-ratio: 4 / 3;
  border-radius: 8px;
}
.lc-dialog__price {
  font-size: var(--cu-font-lead);
}
@media (min-width: 700px) {
  .lc-dialog__top {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
