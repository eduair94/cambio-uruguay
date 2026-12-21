<template>
  <!-- Una fila por emisor y medio de pago: quien mira tiene UNA tarjeta en la mano. El texto va tal
       cual lo publica el emisor; la cifra que ordena no se muestra sola. Por debajo de 960 px la
       tabla se apila sola (default del sitio): nunca se desliza de costado. -->
  <div>
    <VDataTable
      :headers="headers"
      :items="rows"
      :items-per-page="-1"
      hide-default-footer
      item-value="id"
      :row-props="rowProps"
      class="brand-issuers"
      data-testid="brand-issuer-table"
    >
      <template #item.bankName="{ item }">
        <span class="bank-dot" :style="{ background: item.color }" aria-hidden="true" />
        <NuxtLink
          v-if="bankHref(item.bankId)"
          :to="bankHref(item.bankId)!"
          class="font-weight-medium"
        >
          {{ item.bankName }}
        </NuxtLink>
        <span v-else class="font-weight-medium">{{ item.bankName }}</span>
        <VChip
          v-if="mounted && mine.has(item.id)"
          size="x-small"
          color="success"
          variant="flat"
          class="ml-2"
          prepend-icon="mdi-wallet-outline"
        >
          Tus tarjetas
        </VChip>
      </template>
      <template #item.kindLabel="{ item }">
        <VChip
          size="small"
          :color="item.kind === 'credit' ? 'primary' : 'secondary'"
          variant="tonal"
        >
          {{ item.kindLabel }}
        </VChip>
      </template>
      <template #item.text="{ item }">{{ item.text }}</template>
      <template #item.daysLabel="{ item }">{{ item.daysLabel }}</template>
      <template #no-data>
        <span class="text-body-2">El catálogo no publica ningún beneficio para esta marca.</span>
      </template>
    </VDataTable>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { VDataTable } from 'vuetify/components'
import { issuerRows, type BrandIssuerOffer, type IssuerRow } from '~/utils/bankosBrandDetail'
import { BANKOS_BANK_PAGES } from '~/utils/bankosPages'
import { useBankosCardsStore } from '~/stores/bankosCards'

const props = defineProps<{ offers: BrandIssuerOffer[] }>()

const localePath = useLocalePath()
const cardsStore = useBankosCardsStore()
// La selección de tarjetas vive en localStorage: en el servidor no existe, así que la marca "Tus
// tarjetas" aparece recién al montar (si no, la hidratación no coincide).
const mounted = ref(false)
onMounted(() => {
  cardsStore.loadLocal()
  mounted.value = true
})

const rows = computed<IssuerRow[]>(() => issuerRows(props.offers))
/** Filas (`<bankId>_<kind>`) que coinciden con una tarjeta guardada; el id ES el de la tarjeta. */
const mine = computed(() => new Set(cardsStore.cards))

// Sin columnas ordenables: las filas ya vienen en el orden que importa (el que más promete arriba,
// `issuerRows`) y son pocas. Ordenar el texto del beneficio o los días por abecedario no dice nada,
// y en el teléfono la tabla apilada mostraba un «Ordenado por» vacío que no decía cuál era el orden
// (21/12/2026). Sin columnas ordenables Vuetify no lo dibuja.
const headers = [
  { title: 'Banco', key: 'bankName', sortable: false, cellProps: { class: 'cu-cell-title' } },
  { title: 'Tipo', key: 'kindLabel', sortable: false },
  { title: 'Descuento', key: 'text', sortable: false, cellProps: { class: 'cu-cell-prose' } },
  { title: 'Días', key: 'daysLabel', sortable: false },
]

const rowProps = ({ item }: { item: IssuerRow }) =>
  mounted.value && mine.value.has(item.id) ? { class: 'brand-issuers__mine' } : {}

const bankHref = (bankId: string): string | null => {
  const page = BANKOS_BANK_PAGES.find(p => p.bankId === bankId)
  return page ? localePath(`/descuentos-con-tarjeta-uruguay/${page.slug}`) : null
}
</script>

<style scoped>
.bank-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 8px;
  vertical-align: middle;
}
.brand-issuers :deep(.brand-issuers__mine) {
  background: rgba(var(--v-theme-success), 0.08);
}
</style>
