<template>
  <ContentPage :page="APP_NICHES_PAGE">
    <template #after>
      <StatRow :stats="NICHE_STATS" />
    </template>

    <PageSection id="con-lugar" title="Donde todavía hay lugar" free>
      <PhotoTiles :items="NICHE_TILES" icon="mdi-lightbulb-on-outline" />
    </PageSection>

    <PageSection
      id="que-falta"
      title="Qué falta en cada uno"
      intro="Tocá uno para ver quién podría pagar y qué lo puede frenar."
    >
      <FaqPanels :items="NICHE_DETAILS" />
    </PageSection>

    <div class="app-niches__charts">
      <PageSection
        class="app-niches__half"
        id="busquedas"
        title="Cuánto se busca"
        intro="Búsquedas por mes en Google, en Uruguay."
        free
      >
        <RentGuaranteesBars class="h-100" :rows="SEARCH_ROWS" :max="SEARCH_MAX" />
        <template #note>
          Parte de esa gente quiere entrar al sitio oficial. Faltan acompañantes y terneros: su
          frase exacta no tiene cifra. «snig», el portal del ganado, se busca 33.100 veces.
        </template>
      </PageSection>

      <PageSection
        class="app-niches__half"
        id="llenos"
        title="Lo que ya está lleno"
        intro="Apps que contamos por tema."
        free
      >
        <RentGuaranteesBars class="h-100" :rows="FULL_ROWS" :max="FULL_MAX" />
        <template #note>
          Para entrar acá hace falta algo que ninguna tenga. Mirá primero
          <NuxtLink :to="localePath('/apps-hechas-en-uruguay')">las que ya existen</NuxtLink>.
        </template>
      </PageSection>
    </div>

    <PageSection id="no-son" title="Parecen un nicho y no lo son">
      <FactTable :headers="FALSE_NICHE_HEADERS" :items="FALSE_NICHES" />
    </PageSection>

    <PageSection id="como-lo-medimos" title="Cómo lo medimos">
      <ul>
        <li v-for="item in NICHE_METHOD" :key="item">{{ item }}</li>
      </ul>
      <KeyNote
        tone="warning"
        icon="mdi-account-question-outline"
        title="Lugar no es lo mismo que clientes"
      >
        No hablamos con ningún posible cliente. Antes de programar, preguntales si pagarían.
      </KeyNote>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  APP_NICHES_PAGE,
  FALSE_NICHE_HEADERS,
  FALSE_NICHES,
  FULL_MAX,
  FULL_ROWS,
  NICHE_DETAILS,
  NICHE_METHOD,
  NICHE_TILES,
  NICHES_REVIEWED,
  SEARCH_MAX,
  SEARCH_ROWS,
} from '~/utils/appNiches'

const NICHE_STATS = [
  { label: 'Problemas que miramos', value: String(NICHES_REVIEWED) },
  { label: 'Con lugar', value: String(NICHE_TILES.length) },
  { label: 'Temas llenos', value: String(FULL_ROWS.length) },
  { label: 'Con un cliente confirmado', value: '0' },
]

const localePath = useLocalePath()
</script>

<style scoped>
/* From 960 px the two charts are two halves: title, line, card and note share their rows, so the
   cards end together. */
@media (min-width: 960px) {
  .app-niches__charts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--cu-space-5);
  }
  .app-niches__half {
    display: grid;
    grid-row: span 4;
    grid-template-rows: subgrid;
  }
}
</style>
