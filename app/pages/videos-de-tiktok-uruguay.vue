<!--
  Los TikTok que explican algo de Uruguay, por tema y por cuenta. La lista la arma `currency-tiktok-uy`
  (docs/app/TIKTOK_URUGUAY.md); acá se busca y se filtra.
-->
<template>
  <ContentPage :page="TIKTOK_UY_PAGE" :robots="isView ? 'noindex, follow' : undefined">
    <template #lead>
      <template v-if="payload.total">
        <strong>{{ payload.total }}</strong> videos cortos de
        <strong>{{ payload.accounts }}</strong> cuentas que explican precios, trámites, trabajo,
        lugares e historia del país.
      </template>
      <template v-else>{{ TIKTOK_UY_PAGE.lead }}</template>
      Se suman solos varias veces por día y quedan {{ TIKTOK_UY_MAX_AGE_DAYS }} días.
    </template>

    <PageSection v-if="topics.length > 1" id="temas" title="Por tema" free>
      <div class="d-flex flex-wrap ga-2">
        <VChip
          v-for="topic in topics"
          :key="topic.key"
          :to="localePath({ path: TIKTOK_UY_PATH, query: { seccion: topic.key }, hash: '#lista' })"
          :prepend-icon="topic.icon"
          :active="false"
          variant="tonal"
          color="primary"
        >
          {{ topic.label }}
          <span class="ml-2 font-weight-bold">{{ topic.total }}</span>
        </VChip>
      </div>
    </PageSection>

    <VideosTiktokDirectory :directory="directory" class="cu-gap-below" />

    <PageSection
      id="sugerir"
      title="¿Qué cuenta falta?"
      intro="Decinos cuál. Si la cuenta es tuya y preferís no aparecer, también."
    >
      <SurfaceCard>
        <FeedbackForm
          embedded
          lock-kind
          initial-kind="suggestion"
          anchor-id="sugerir-cuenta"
          :prompt="{ label: '¿Qué cuenta de TikTok?', placeholder: 'Ej.: @cuenta, y de qué habla' }"
        />
      </SurfaceCard>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { TIKTOK_UY_MAX_AGE_DAYS, TIKTOK_UY_PAGE } from '~/utils/tiktokUy'
import { TIKTOK_UY_SECTIONS } from '~/utils/tiktokUySections'
import { TIKTOK_UY_PATH } from '~/utils/videoPages'

const localePath = useLocalePath()
const directory = useTiktokUyDirectory()
await directory.ready
const { payload, isView } = directory

const topics = computed(() =>
  TIKTOK_UY_SECTIONS.flatMap(section => {
    const total = payload.value.sections.find(({ key }) => key === section.key)?.total
    return total ? [{ ...section, total }] : []
  })
)
</script>
