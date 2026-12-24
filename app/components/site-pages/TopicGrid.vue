<template>
  <!-- One tile per topic, in the menu's three groups: what it is, how many pages, and which of them
       people visit most. Plain anchors and one click handler, like the cards below them. -->
  <div class="sp-grid-wrap" @click="onLinkClick">
    <section
      v-for="cluster in clusters"
      :key="cluster.id"
      class="sp-cluster"
      :aria-labelledby="`sp-cluster-${cluster.id}`"
    >
      <h2 :id="`sp-cluster-${cluster.id}`" class="cu-eyebrow sp-cluster-title">
        {{ t(cluster.titleKey) }}
      </h2>
      <ul class="sp-tiles cu-list-reset">
        <li v-for="topic in cluster.topics" :key="topic.id">
          <a
            :href="localePath(sitePagesPath(topic.id))"
            class="cu-surface sp-card sp-tile"
            data-testid="site-pages-topic-tile"
          >
            <span class="sp-tile-head">
              <span class="sp-icon sp-icon--lg" aria-hidden="true">
                <i class="mdi" :class="topic.icon" />
              </span>
              <span class="sp-tile-count">{{ topic.count }} páginas</span>
            </span>
            <span class="sp-tile-title">{{ t(topic.titleKey) }}</span>
            <span class="sp-tile-blurb">{{ t(topic.blurbKey) }}</span>
            <span v-if="topic.top" class="sp-tile-top">
              <i class="mdi mdi-fire" aria-hidden="true" />
              La más visitada: <strong>{{ topic.top }}</strong>
            </span>
          </a>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { NAV_CLUSTERS } from '~/utils/siteNav'
import { sitePagesPath, type SitePagesData } from '~/utils/sitePages'
import { createSpaLinkHandler } from '~/utils/spaLinks'

const props = defineProps<{ data: SitePagesData }>()

const { t } = useI18n()
const localePath = useLocalePath()
const onLinkClick = createSpaLinkHandler(path => navigateTo(path))

/** The best-ranked page of each topic, by its menu title. */
const topOf = computed(() => {
  const best = new Map<string, { rank: number; labelKey: string }>()
  for (const row of props.data.rows) {
    const rank = props.data.ranks[row.to]
    if (typeof rank !== 'number') continue
    const seen = best.get(row.section)
    if (!seen || rank < seen.rank) best.set(row.section, { rank, labelKey: row.labelKey })
  }
  return best
})

const clusters = computed(() =>
  NAV_CLUSTERS.map(cluster => ({
    ...cluster,
    topics: props.data.topics
      .filter(topic => topic.cluster === cluster.id)
      .map(topic => {
        const top = topOf.value.get(topic.id)
        return { ...topic, top: top ? t(top.labelKey) : '' }
      }),
  })).filter(cluster => cluster.topics.length)
)
</script>

<style scoped src="./cards.css"></style>

<style scoped>
.sp-cluster {
  margin: 0 0 32px;
}

.sp-cluster-title {
  margin: 0 0 12px;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.sp-tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  gap: 12px;
}

.sp-tile {
  flex-direction: column;
  gap: 8px;
  padding: 18px;
}

.sp-tile-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.sp-tile-count {
  font-size: var(--cu-font-meta);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.sp-tile-title {
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.35;
}

.sp-tile-blurb {
  font-size: 0.875rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.sp-tile-top {
  margin-top: auto;
  padding-top: 6px;
  font-size: 0.8rem;
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.sp-tile-top .mdi {
  color: var(--cu-warning-ink);
}
</style>
