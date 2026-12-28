<!-- What is good and what is bad of each car, for the version on screen, and who it is for. -->
<template>
  <div class="ev-verdicts cu-compare-keys">
    <article
      v-for="(column, index) in columns"
      :key="column.model.slug"
      class="cu-surface ev-verdict"
      :aria-labelledby="`ev-verdict-${column.model.slug}`"
    >
      <h3 :id="`ev-verdict-${column.model.slug}`" class="ev-verdict__name" translate="no">
        <CarsCompareKeyMark :index="index" :size="14" />{{ column.name }}
      </h3>
      <p class="ev-verdict__for">
        <b>Es para vos si:</b> <span>{{ column.model.forYou }}</span>
      </p>
      <template v-for="side in sides(column)" :key="side.title">
        <h4 class="ev-verdict__side">{{ side.title }}</h4>
        <ul class="cu-list-reset ev-verdict__list">
          <li v-for="point in side.points" :key="point">
            <VIcon :icon="side.icon" :color="side.color" size="18" aria-hidden="true" />
            <span>{{ point }}</span>
          </li>
        </ul>
      </template>
      <VBtn
        :to="localePath(adverts(column))"
        variant="tonal"
        color="primary"
        class="ev-verdict__adverts text-none"
        append-icon="mdi-arrow-right"
        >Ver los avisos 0 km</VBtn
      >
    </article>
  </div>
</template>

<script setup lang="ts">
import { carNewCarsLocation } from '~/utils/carNewPrice'
import { evPoints, type EvColumn } from '~/utils/electricCarCompare'

defineProps<{ columns: EvColumn[] }>()
const localePath = useLocalePath()
const adverts = ({ model }: EvColumn) =>
  carNewCarsLocation({ brandSlug: model.brandSlug, marketSlug: model.slug })

const sides = ({ model, version }: EvColumn) => [
  {
    title: 'A favor',
    icon: 'mdi-check-circle',
    color: 'success',
    points: evPoints(model.pros, version),
  },
  {
    title: 'En contra',
    icon: 'mdi-minus-circle-outline',
    color: 'warning',
    points: evPoints(model.cons, version),
  },
]
</script>

<style scoped>
.ev-verdicts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: var(--cu-card-gap);
}
.ev-verdict {
  display: flex;
  flex-direction: column;
  padding: var(--cu-space-4);
}
.ev-verdict__name {
  display: flex;
  gap: var(--cu-space-2);
  align-items: center;
  margin: 0;
  font-size: var(--cu-font-title);
  line-height: 1.3;
}
.ev-verdict__for {
  margin: var(--cu-space-2) 0 0;
  line-height: 1.5;
}
.ev-verdict__side {
  margin: var(--cu-space-4) 0 var(--cu-space-2);
  font-size: var(--cu-font-secondary);
  line-height: 1.3;
}
.ev-verdict__list {
  display: grid;
  gap: var(--cu-space-2);
}
.ev-verdict__list > li {
  display: flex;
  gap: var(--cu-space-2);
  align-items: flex-start;
  font-size: var(--cu-font-secondary);
  line-height: 1.45;
}
.ev-verdict__list .v-icon {
  flex: none;
  margin-top: 2px;
}
.ev-verdict__adverts {
  align-self: flex-start;
  margin-top: var(--cu-space-4);
}
/* Cards of one row are as tall as the longest: the buttons line up at the bottom. */
@media (min-width: 600px) {
  .ev-verdict__list:last-of-type {
    margin-bottom: auto;
  }
}
</style>
