<!--
  One evaluation, whole. The card already brought the name, the idea and the score, so the popup opens
  with them at once and asks for the rest (`/api/incubadoras/ideas/<slug>`) only when it lacks it.
-->
<template>
  <VDialog
    v-model="open"
    :max-width="720"
    :fullscreen="smAndDown"
    scrollable
    :close-on-back="false"
    :aria-labelledby="titleId"
    @after-leave="restoreFocus"
  >
    <VCard v-if="idea">
      <DialogHeader
        icon="mdi-lightbulb-on-outline"
        :title="idea.name"
        :title-id="titleId"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText>
        <!-- The grid goes inside: VCardText is the scroller, and a grid of its own fixed height
             squeezes the alert until its text is cut. -->
        <div class="idea-dialog">
          <div class="idea-dialog__top">
            <IncubatedIdeasPathChip :id="idea.path" />
            <IncubatedIdeasScore :score="idea.score" />
          </div>
          <p class="idea-dialog__idea">{{ idea.idea }}</p>

          <LoadingState
            v-if="status === 'loading'"
            variant="block"
            label="Abriendo la evaluación…"
          />
          <LoadError v-else-if="status === 'error'" @retry="load" />

          <template v-else-if="detail">
            <VAlert
              v-if="detail.site?.status === 'up'"
              type="info"
              variant="tonal"
              density="compact"
            >
              Su sitio respondía el {{ formatIsoDay(detail.site.checkedAt) }}: puede seguir activo.
              Escribiles antes de empezar.
            </VAlert>
            <IncubatedIdeasEvaluation :idea="detail" />
            <p class="idea-dialog__origin">
              {{ IDEA_SOURCE[detail.source].state
              }}<template v-if="detail.startYear"> (empezó en {{ detail.startYear }})</template>.
              Evaluada por una IA el {{ formatIsoDay(detail.evaluatedAt) }} a partir de su ficha
              pública.
            </p>
          </template>
        </div>
      </VCardText>
      <VCardActions class="cu-actions pa-4">
        <VBtn color="primary" variant="flat" :to="localePath(ideaPath(idea.slug))">
          Ver la ficha completa
        </VBtn>
        <IncubatedIdeasCopy v-if="detail" :idea="detail" />
      </VCardActions>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { formatIsoDay } from '~/utils/format'
import { IDEA_SOURCE, type IdeaDetail, type IdeaRow } from '~/utils/ideaEvaluation'
import { ideaPath } from '~/utils/ideaPage'

const props = defineProps<{
  idea: IdeaRow | null
  /** The evaluations the page already has. */
  loaded: readonly IdeaDetail[]
}>()
const open = defineModel<boolean>('open', { default: false })

const { smAndDown } = useDisplay()
const localePath = useLocalePath()
const titleId = useId()
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)

const cache = new Map<string, IdeaDetail>()
const detail = ref<IdeaDetail | null>(null)
const status = ref<'ready' | 'loading' | 'error'>('ready')

async function load() {
  const slug = props.idea?.slug
  if (!slug) return
  detail.value = props.loaded.find(item => item.slug === slug) ?? cache.get(slug) ?? null
  status.value = detail.value ? 'ready' : 'loading'
  if (detail.value) return
  try {
    const fetched = await $fetch<IdeaDetail>(`/api/incubadoras/ideas/${slug}`)
    cache.set(slug, fetched)
    // Another idea may have been opened while this one was on its way.
    if (props.idea?.slug !== slug) return
    detail.value = fetched
    status.value = 'ready'
  } catch {
    if (props.idea?.slug === slug) status.value = 'error'
  }
}
watch(
  () => open.value && props.idea?.slug,
  opened => opened && load()
)
</script>

<style scoped>
.idea-dialog {
  display: grid;
  gap: var(--cu-space-5);
}
.idea-dialog p {
  margin: 0;
  line-height: 1.55;
}
.idea-dialog__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--cu-space-3);
}
.idea-dialog__idea {
  font-size: var(--cu-font-lead);
  font-weight: 600;
}
.idea-dialog__origin {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
</style>
