<!-- Las semanas publicadas, de la más nueva a la más vieja. Cada una la arma `currency-video-pages`. -->
<template>
  <ContentPage :page="VIDEO_WEEKS_PAGE" :robots="weeks.length ? undefined : 'noindex, follow'">
    <PageSection id="semanas" title="Todas las semanas" free>
      <VAlert v-if="error" type="warning" variant="tonal">
        No pudimos cargar las semanas en este momento. Probá de nuevo en unos minutos.
      </VAlert>
      <VAlert v-else-if="!weeks.length" type="info" variant="tonal">
        Todavía no hay ninguna semana publicada. La primera sale un lunes, con los videos de la
        semana anterior.
      </VAlert>
      <ul v-else class="weeks cu-list-reset">
        <li v-for="week in weeks" :key="week.slug">
          <VCard
            :to="localePath(videoWeekPath(week.slug))"
            variant="flat"
            class="cu-panel weeks__card"
          >
            <div v-if="week.covers.length" class="weeks__covers" aria-hidden="true">
              <img
                v-for="cover in week.covers"
                :key="cover"
                class="cu-cover"
                :src="cover"
                alt=""
                width="240"
                height="135"
                loading="lazy"
                decoding="async"
              />
            </div>
            <div class="weeks__body">
              <p class="weeks__when">{{ videoWeekLabel(week.week) }}</p>
              <h3 class="cu-block-title mb-0">{{ week.title }}</h3>
              <p class="mb-0">{{ glueFigures(week.lead) }}</p>
              <p class="weeks__when">{{ week.total }} videos</p>
            </div>
          </VCard>
        </li>
      </ul>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { glueFigures } from '~/utils/ogCardText'
import {
  VIDEO_WEEKS_PAGE,
  type VideoWeekRow,
  videoWeekLabel,
  videoWeekPath,
} from '~/utils/videoPages'

const localePath = useLocalePath()
const { data: weeks, error } = await useFetch<VideoWeekRow[]>('/api/videos/semanas', {
  key: 'video-weeks',
  default: () => [],
})
</script>

<style scoped>
.weeks {
  display: grid;
  gap: var(--cu-card-gap);
}
.weeks__covers {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 2px;
}
.weeks__covers img {
  display: block;
  width: 100%;
  height: 120px;
}
.weeks__body {
  display: grid;
  align-content: center;
  gap: var(--cu-space-2);
  padding: var(--cu-space-4);
}
.weeks__when {
  margin: 0;
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* One week per row: covers on the left, so the first week alone fills the page too. */
@media (min-width: 740px) {
  .weeks__card {
    display: grid;
    grid-template-columns: 360px minmax(0, 1fr);
  }
  .weeks__covers img {
    height: 100%;
    min-height: 168px;
  }
}
</style>
