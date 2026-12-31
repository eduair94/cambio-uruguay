<!--
  Qué comida se puede abrir en un local y, de la elegida, las mismas cuentas de /donde-abrir-un-negocio-uruguay con el
  precio y el tamaño de ese local. Va dentro de su vista rápida: se pide recién al abrirla.
-->
<template>
  <LoadError v-if="failed" @retry="load()" />
  <LoadingState
    v-else-if="!data"
    label="Haciendo las cuentas"
    variant="skeleton"
    type="list-item-two-line@3, article"
  />
  <div v-else class="lc-accounts" data-testid="local-cuentas">
    <section>
      <h3 class="cu-block-title">Qué se puede abrir acá</h3>
      <p class="mb-2">
        De cada 100 locales así, cuántos cubrirían los costos y el sueldo del dueño. Tocá uno para
        ver sus cuentas.
      </p>
      <ul class="lc-accounts__kinds cu-list-reset">
        <li v-for="option in visible" :key="option.rubro">
          <VListItem
            role="button"
            rounded
            color="primary"
            :active="option.rubro === kind"
            :aria-pressed="option.rubro === kind"
            :prepend-icon="rubroOfKey(option.rubro).icon"
            @click="choose(option.rubro)"
          >
            <VListItemTitle>{{ rubroOfKey(option.rubro).title }}</VListItemTitle>
            <VListItemSubtitle>
              <span>Quedan {{ roughPesos(option.takesUyu) }} por mes</span> ·
              <span>ya hay {{ formatCount(option.rivals) }} a 800 m</span>
            </VListItemSubtitle>
            <template #append>
              <strong class="cu-num">{{ formatCount(option.chance) }} de 100</strong>
            </template>
          </VListItem>
        </li>
      </ul>
      <VBtn
        v-if="visible.length < options.length"
        variant="text"
        color="link"
        class="cu-btn-flush"
        append-icon="mdi-chevron-down"
        @click="all = true"
      >
        Ver los demás tipos
      </VBtn>
    </section>
    <section :aria-busy="pending">
      <h3 class="cu-block-title">{{ rubroOfKey(data.economia.rubro).title }}</h3>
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
  </div>
</template>

<script setup lang="ts">
import { formatCount } from '~/utils/apiKeys'
import type { PremiseCard, PremiseDetail } from '~/utils/negocioLocales'
import { roughPesos, rubroOfKey } from '~/utils/negocioNichos'

/** Un local por instancia: quien la usa le pone `:key`. */
const props = defineProps<{ premise: PremiseCard }>()

const kind = ref(props.premise.options[0]!.rubro)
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
onMounted(load)
function choose(rubro: string) {
  kind.value = rubro
  load()
}

const SHOWN = 4
const all = ref(false)
const options = computed(() => data.value?.premise.options ?? [])
const visible = computed(() =>
  options.value.filter(({ rubro }, index) => all.value || index < SHOWN || rubro === kind.value)
)
</script>

<style scoped>
@layer vuetify-overrides.cu-reset {
  :where(.lc-accounts) :where(p, h3) {
    margin: 0;
  }
}
.lc-accounts {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--cu-space-6);
  margin-top: var(--cu-space-2);
}
.lc-accounts__kinds {
  display: grid;
  gap: var(--cu-space-1);
}
/* Con el alto de renglón de Vuetify se cortaban las letras que bajan. */
.lc-accounts__kinds :deep(.v-list-item-subtitle) {
  line-height: 1.4;
  letter-spacing: normal;
}
</style>
