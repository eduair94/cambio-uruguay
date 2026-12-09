<template>
  <!-- Every topic, to jump between them: chips from 600px, one select on a phone (18 chips would
       take half a screen there). -->
  <nav class="sp-topics" aria-label="Temas" data-testid="site-pages-topics">
    <div class="sp-topic-chips d-none d-sm-flex">
      <VChip
        :to="localePath(SITE_PAGES_PATH)"
        :variant="current ? 'tonal' : 'flat'"
        :color="current ? undefined : 'primary'"
        size="small"
      >
        Todos los temas
      </VChip>
      <VChip
        v-for="topic in topics"
        :key="topic.id"
        :to="localePath(sitePagesPath(topic.id))"
        :variant="topic.id === current ? 'flat' : 'tonal'"
        :color="topic.id === current ? 'primary' : undefined"
        :aria-current="topic.id === current ? 'page' : undefined"
        size="small"
        :prepend-icon="topic.icon"
      >
        {{ t(topic.titleKey) }}
      </VChip>
    </div>
    <VSelect
      :model-value="current ?? ''"
      :items="items"
      label="Tema"
      hide-details
      density="comfortable"
      class="d-sm-none"
      @update:model-value="go"
    />
  </nav>
</template>

<script setup lang="ts">
import { SITE_PAGES_PATH, sitePagesPath, type SitePagesTopic } from '~/utils/sitePages'

const props = defineProps<{
  topics: readonly SitePagesTopic[]
  /** Section id of the page shown, `null` on the index. */
  current: string | null
}>()

const { t } = useI18n()
const localePath = useLocalePath()

const items = computed(() => [
  { title: 'Todos los temas', value: '' },
  ...props.topics.map(topic => ({
    title: `${t(topic.titleKey)} (${topic.count})`,
    value: topic.id,
  })),
])

function go(value: unknown) {
  const id = typeof value === 'string' ? value : ''
  if (id === (props.current ?? '')) return
  navigateTo(localePath(id ? sitePagesPath(id) : SITE_PAGES_PATH))
}
</script>

<style scoped>
.sp-topics {
  margin: 0 0 28px;
}

.sp-topic-chips {
  flex-wrap: wrap;
  gap: 8px;
}

/* The chosen topic is a filled chip with white text; Vuetify's state overlay over a selected,
   hovered and focused chip washes it pale (same fix as /guias). */
.sp-topic-chips :deep(.v-chip--variant-flat .v-chip__overlay) {
  opacity: 0;
}
</style>
