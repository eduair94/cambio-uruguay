<template>
  <section class="ranking-tier-board" :aria-label="ariaLabel">
    <div v-for="tier in tiers" :key="tier.id" class="ranking-tier-row" :data-tier="tier.id">
      <div class="ranking-tier-label" :style="tierStyle(tier.id)">{{ tier.id }}</div>
      <div class="ranking-tier-content">
        <p class="ranking-tier-blurb">{{ tier.blurb }}</p>
        <div class="ranking-tier-items">
          <component
            :is="item.href.startsWith('/') ? NuxtLink : 'a'"
            v-for="item in itemsFor(tier.id)"
            :key="item.id"
            class="ranking-tier-item"
            v-bind="item.href.startsWith('/') ? { to: item.href } : { href: item.href }"
          >
            <UsefulAppsIcon v-if="item.icon" :name="item.name" :src="item.icon" :size="32" />
            <span v-else class="ranking-tier-mono" :style="monoStyle(item.brandId ?? item.id)">
              {{ monogram(item.name) }}
            </span>
            <span class="ranking-tier-name">{{ item.name }}</span>
            <span class="ranking-tier-score">{{ item.score }}</span>
          </component>
          <span v-if="!itemsFor(tier.id).length" class="ranking-tier-empty">Sin opciones</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { monogram, monoStyle, readableOn } from '~/utils/brandColors'
import {
  RANKING_TIERS,
  RANKING_TIER_COLORS,
  rankingTierForScore,
  type RankingTierId,
} from '~/utils/rankingTiers'

// A path goes through the router (a page of its own); an `#anchor` stays a plain link.
const NuxtLink = resolveComponent('NuxtLink')

export interface RankingTierItem {
  id: string
  name: string
  score: number
  href: string
  brandId?: string
  /** The issuer's logo; without it, its monogram. */
  icon?: string | null
}

const props = defineProps<{
  items: readonly RankingTierItem[]
  ariaLabel: string
  /** Leave out the tiers nobody is in. */
  hideEmpty?: boolean
}>()

const tiers = computed(() =>
  props.hideEmpty ? RANKING_TIERS.filter(tier => itemsFor(tier.id).length) : RANKING_TIERS
)

function itemsFor(tier: RankingTierId): readonly RankingTierItem[] {
  return props.items.filter(item => rankingTierForScore(item.score) === tier)
}

function tierStyle(tier: RankingTierId): Record<string, string> {
  const background = RANKING_TIER_COLORS[tier]
  return { background, color: readableOn(background) }
}
</script>

<style scoped>
.ranking-tier-board {
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 16px;
}

.ranking-tier-row {
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr);
  min-height: 108px;
  background: rgba(var(--v-theme-surface), 0.75);
}

.ranking-tier-row + .ranking-tier-row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.ranking-tier-label {
  display: grid;
  place-items: center;
  font-size: 2rem; /* glyph */
  font-weight: 950;
  letter-spacing: -0.06em;
}

.ranking-tier-content {
  min-width: 0;
  padding: 12px 14px 14px;
}

.ranking-tier-blurb {
  margin: 0 0 9px;
  color: rgba(var(--v-theme-on-surface), 0.72);
  font-size: 0.75rem;
}

.ranking-tier-items {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ranking-tier-item {
  display: inline-flex;
  min-width: 164px;
  max-width: 260px;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: inherit;
  text-decoration: none;
  transition: border-color 150ms ease;
}

.ranking-tier-item:hover,
.ranking-tier-item:focus-visible {
  border-color: rgb(var(--v-theme-primary));
}

.ranking-tier-item:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 2px;
}

.ranking-tier-mono {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 900;
}

.ranking-tier-name {
  min-width: 0;
  flex: 1;
  font-size: var(--cu-font-meta);
  font-weight: 700;
  line-height: 1.3;
  /* El nombre va entero, en los renglones que necesite: un corte con puntos suspensivos caía justo
     en la palabra que distingue a dos tarjetas (LATAM Pass Platinum / Internacional). */
  overflow-wrap: anywhere;
  text-wrap: balance;
}

.ranking-tier-score {
  font-size: var(--cu-font-meta);
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.ranking-tier-empty {
  padding: 8px 2px;
  /* 0.42 measured ~3:1 on the dark surface; small text needs 4.5:1. */
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: 0.75rem;
}

@media (max-width: 599px) {
  .ranking-tier-row {
    grid-template-columns: 52px minmax(0, 1fr);
  }

  .ranking-tier-label {
    font-size: 1.55rem; /* glyph */
  }

  .ranking-tier-content {
    padding: 10px;
  }

  .ranking-tier-item {
    width: 100%;
    max-width: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ranking-tier-item {
    transition: none;
  }
}
</style>
