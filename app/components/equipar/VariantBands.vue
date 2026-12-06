<!--
  «Cuánto sale hoy, por tipo»: one card per variant with the new-price band and the used median.
  Shared by /equipar-casa-uruguay/<categoria>, /monopatines-electricos-uruguay and
  /bicicletas-electricas-uruguay, which wrote the same markup and the same CSS three times.
  The title row is a slot (`#head`) so a page can put a photo beside the name; by default it is
  the variant's name.
-->
<template>
  <div class="variant-grid">
    <article v-for="item in items" :key="item.key" class="variant-card">
      <slot name="head" :item="item">
        <h3>{{ item.variantLabel }}</h3>
      </slot>

      <template v-if="item.newBand">
        <p class="variant-median">
          <span class="amount">{{ money(item.newBand.median) }}</span>
          <span class="variant-tag">mediana nuevo</span>
        </p>
        <p class="variant-band">
          La mitad de los avisos entre {{ money(item.newBand.p25) }} y
          {{ money(item.newBand.p75) }} ({{ item.newBand.n }} avisos nuevos).
        </p>
      </template>
      <p v-else class="muted">Nuevo: sin datos suficientes.</p>

      <p v-if="usedNotAdvised" class="variant-used muted">Usado: no se recomienda.</p>
      <p v-else-if="item.usedBand" class="variant-used">
        Usado: mediana {{ money(item.usedBand.median) }} ({{ item.usedBand.n }} avisos)<span
          v-if="item.usedSavingPct"
          class="saving"
          >{{ savingText(Math.round(item.usedSavingPct)) }}</span
        >.
      </p>
      <p v-else class="variant-used muted">Usado: sin datos suficientes.</p>
    </article>
  </div>
</template>

<script setup lang="ts" generic="T extends VariantBandItem">
import type { VariantBandItem } from '~/utils/variantBands'

withDefaults(
  defineProps<{
    items: readonly T[]
    money: (value: number) => string
    /** The category says not to buy it used (equipar's `usedOk: false`). */
    usedNotAdvised?: boolean
    /** What follows the used median when it is cheaper, from the rounded percentage. */
    savingText?: (pct: number) => string
  }>(),
  {
    usedNotAdvised: false,
    savingText: (pct: number) => `, alrededor de ${pct} % menos que la mediana nueva`,
  }
)
</script>

<style scoped>
.variant-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 16px;
  margin-top: 18px;
}
.variant-card {
  padding: 20px;
  border: 1px solid rgba(var(--v-border-color), 0.25);
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}
.variant-card h3 {
  margin: 0;
  font-size: 1.05rem;
}
.variant-card p {
  margin: 12px 0 0;
}
.variant-median {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
}
.variant-median .amount {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.variant-tag {
  font-size: 0.8rem;
  opacity: 0.7;
}
.variant-band,
.variant-used {
  font-size: 0.875rem;
}
.saving {
  font-weight: 700;
  color: rgb(var(--v-theme-success));
}
/* 0.66 es el piso que todavía pasa 4.5:1 sobre el lienzo claro (medido en el hub). */
.muted {
  opacity: 0.66;
  font-size: 0.875rem;
}
</style>
