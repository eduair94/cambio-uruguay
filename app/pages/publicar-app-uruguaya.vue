<template>
  <ContentPage :page="PUBLISH_APP_PAGE">
    <PageSection id="enviar" title="Mandá la tuya" free>
      <AppsHechasForm />
    </PageSection>

    <PageSection v-if="examples.length" id="ejemplos" title="Así quedan en el directorio">
      <template #intro>
        Las últimas que sumamos. Ya hay
        <NuxtLink :to="localePath(HECHAS_EN_UY_PATH)">{{ list?.total }} apps y webs</NuxtLink> y
        <NuxtLink :to="localePath(JUEGOS_HECHOS_EN_UY_PATH)">{{ list?.games }} juegos</NuxtLink>.
      </template>
      <PhotoTiles :items="examples" icon="mdi-application-outline" proper />
    </PageSection>

    <PageSection id="que-entra" title="Qué entra y qué no">
      <FactTable :headers="RULE_HEADERS" :items="PUBLISH_APP_RULES" />
    </PageSection>

    <PageSection id="como" title="Qué pasa después">
      <StepList :steps="PUBLISH_APP_STEPS" />
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import type { AppsHechasResponse } from '~/utils/appsHechasDirectory'
import { HECHAS_EN_UY_PATH, JUEGOS_HECHOS_EN_UY_PATH } from '~/utils/appsHechasEnUruguay'
import {
  PUBLISH_APP_PAGE,
  PUBLISH_APP_RULES,
  PUBLISH_APP_STEPS,
  publishAppExamples,
} from '~/utils/publishApp'

const RULE_HEADERS = [
  { key: 'topic', title: 'Qué miramos' },
  { key: 'yes', title: 'Entra', prose: true },
  { key: 'no', title: 'No entra', prose: true },
]

const localePath = useLocalePath()
// Without the list (no database, or the API down) the page keeps everything but the examples.
const { data: list } = await useAsyncData('publicar-app-ejemplos', () =>
  $fetch<AppsHechasResponse>('/api/apps-hechas', {
    query: { coleccion: 'apps', orden: 'recientes' },
  }).then(({ items, summary }) => ({
    total: summary.total,
    games: summary.games,
    items: items
      .filter(item => item.image)
      .slice(0, 4)
      .map(({ id, name, image }) => ({ id, name, image })),
  }))
)
const examples = computed(() => publishAppExamples(list.value?.items ?? [], localePath))
</script>
