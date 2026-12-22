<!--
  «Descuentos por rubro»: la otra entrada al mismo catálogo de /descuentos-con-tarjeta-uruguay.

  Quien busca «descuentos en farmacias» no sabe todavía qué banco quiere: cada fila dice quién
  lidera el rubro y quiénes le siguen, y el nombre del rubro lleva a su comparativa completa.
  Hasta el 21/12/2026 el podio era prosa («OCA · 65, Itaú · 11») y los enlaces a las páginas de
  rubro eran una segunda lista de fichas con los mismos nombres debajo de la tabla. Ahora el podio
  son emisores con su punto de color y el enlace está en la fila; los rubros con página que no
  tienen fila en esta lectura quedan como fichas al pie, así ninguna página de rubro pierde su
  enlace desde acá.
-->
<template>
  <section class="category-board mt-8">
    <h2 class="text-h6 font-weight-bold mb-1">Descuentos por rubro</h2>
    <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 75ch">
      ¿Con qué tarjeta conviene el supermercado, la farmacia o salir a comer? El emisor con más
      marcas adheridas en cada rubro y los dos que le siguen.
    </p>
    <template v-if="categories.length">
      <VTable class="cu-mobile-cards">
        <thead>
          <tr>
            <th scope="col">Rubro</th>
            <th scope="col" class="cu-num">Marcas</th>
            <th scope="col">Lidera</th>
            <th scope="col">Le siguen</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.category">
            <td data-label="">
              <v-icon size="small" class="mr-2" aria-hidden="true">{{ row.icon }}</v-icon>
              <NuxtLink v-if="row.to" class="cu-link" :to="row.to">{{ row.label }}</NuxtLink>
              <template v-else>{{ row.label }}</template>
            </td>
            <td class="cu-num" data-label="Marcas">
              <BankosShareBar :value="row.brands" :max="maxBrands" />
              <span class="category-board__count">{{ fmt(row.brands) }}</span>
            </td>
            <td data-label="Lidera">
              <span v-if="row.podium[0]" class="podium podium--lead">
                <span
                  class="bank-dot"
                  :style="{ background: colorOf(row.podium[0].bankId) }"
                  aria-hidden="true"
                />
                {{ row.podium[0].name }}
                <span class="podium__count">{{ fmt(row.podium[0].brands) }}</span>
              </span>
            </td>
            <td class="cu-cell-prose" data-label="Le siguen">
              <span v-if="row.podium.length > 1" class="podium-list">
                <span v-for="p in row.podium.slice(1)" :key="p.bankId" class="podium">
                  <span
                    class="bank-dot"
                    :style="{ background: colorOf(p.bankId) }"
                    aria-hidden="true"
                  />
                  {{ p.name }}
                  <span class="podium__count">{{ fmt(p.brands) }}</span>
                </span>
              </span>
              <template v-else>—</template>
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-caption text-medium-emphasis mt-2 mb-0" style="max-width: 75ch">
        Cada número es la cantidad de marcas. Una marca puede tener beneficio con más de un emisor,
        así que las cuentas de un rubro se superponen. El nombre del rubro abre su comparativa
        completa, con la lista de marcas.
      </p>
    </template>
    <div v-if="loosePages.length" class="d-flex flex-wrap align-center ga-2 mt-3">
      <span class="text-caption text-medium-emphasis">Otros rubros:</span>
      <v-chip
        v-for="rubro in loosePages"
        :key="rubro.slug"
        size="small"
        variant="tonal"
        :prepend-icon="rubro.icon"
        :to="localePath(`/descuentos-con-tarjeta-uruguay/rubro/${rubro.slug}`)"
      >
        {{ rubro.label }}
      </v-chip>
    </div>
  </section>
</template>

<script setup lang="ts">
import { BANKOS_BANKS } from '~/utils/bankos'
import type { HubCategory } from '~/utils/bankosHub'
import {
  BANKOS_CATEGORY_PAGES,
  bankosCategoryIcon,
  categoryPageForCategory,
} from '~/utils/bankosPages'

const props = defineProps<{ categories: HubCategory[] }>()

const localePath = useLocalePath()

const numberFormat = new Intl.NumberFormat('es-UY')
function fmt(n: number): string {
  return numberFormat.format(n)
}

const colors: Record<string, string> = Object.fromEntries(BANKOS_BANKS.map(b => [b.id, b.color]))
function colorOf(bankId: string): string {
  return colors[bankId] ?? 'currentColor'
}

const maxBrands = computed(() => Math.max(1, ...props.categories.map(c => c.brands)))
const rows = computed(() =>
  props.categories.map(c => {
    const page = categoryPageForCategory(c.category)
    return {
      ...c,
      icon: bankosCategoryIcon(c.category),
      to: page ? localePath(`/descuentos-con-tarjeta-uruguay/rubro/${page.slug}`) : '',
    }
  })
)

/** Las páginas de rubro que ninguna fila enlaza (sin datos, o un rubro fuera de esta lectura). */
const loosePages = computed(() => {
  const linked = new Set(props.categories.map(c => c.category))
  return BANKOS_CATEGORY_PAGES.filter(p => !linked.has(p.category))
})
</script>

<style scoped>
/* Un ancho fijo para la cifra: sin él, cada barra arrancaba en un lugar distinto. */
.category-board__count {
  display: inline-block;
  min-width: 5ch;
}
.bank-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: 0 0 auto;
}
/* Un emisor del podio: punto, nombre y cuántas marcas. */
.podium {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.podium--lead {
  font-weight: 600;
}
.podium__count {
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
  font-weight: 400;
}
.podium-list {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}
</style>
