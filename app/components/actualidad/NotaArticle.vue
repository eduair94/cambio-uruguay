<!-- An article of /actualidad on the site's page frame (`ContentPage`). Its text is data. -->
<template>
  <ContentPage :page="page">
    <template #lead><RichText :text="nota.lead" /></template>
    <template #after>
      <p class="text-body-2 text-medium-emphasis mb-0">
        Publicada el <time :datetime="nota.publishedAt">{{ when(nota.publishedAt) }}</time>
        <template v-if="nota.updates.length">
          · actualizada el <time :datetime="nota.updatedAt">{{ when(nota.updatedAt) }}</time>
        </template>
      </p>
      <VAlert v-if="nota.developing" type="info" variant="tonal" density="compact" class="mt-4">
        Esta historia sigue en curso. Lo que leés es lo confirmado hasta la última actualización.
      </VAlert>
      <StatRow v-if="nota.stats?.length" :stats="nota.stats" class="mt-4" />
    </template>

    <PageSection
      v-for="section in nota.sections"
      :id="section.id"
      :key="section.id"
      :title="section.title"
      :intro="section.intro"
    >
      <ContentBlock v-for="(block, index) in section.blocks" :key="index" :block="block" />
    </PageSection>

    <PageSection v-if="nota.updates.length" id="que-cambio" title="Qué cambió en esta nota">
      <BulletList>
        <li v-for="update in newestFirst" :key="update.at">
          <time :datetime="update.at" class="font-weight-medium">{{ when(update.at) }}</time
          >: {{ update.text }}
        </li>
      </BulletList>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { notaPage, type Nota } from '~/utils/actualidad'
import { formatSiteDateTime } from '~/utils/format'

const props = defineProps<{ nota: Nota }>()
const { locale } = useI18n()

const page = computed(() => notaPage(props.nota))
const newestFirst = computed(() => [...props.nota.updates].reverse())
const when = (iso: string) =>
  formatSiteDateTime(iso, locale.value, { day: 'numeric', month: 'long', year: 'numeric' })
</script>
