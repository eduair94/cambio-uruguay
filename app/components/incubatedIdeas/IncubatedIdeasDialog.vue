<!--
  One evaluation, whole. The card already brought the name, the idea and the score, so the popup opens
  with them at once and asks for the rest (`/api/incubadoras/ideas/<key>`) only when it lacks it.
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
      <VCardText class="idea-dialog">
        <div class="idea-dialog__top">
          <IncubatedIdeasPathChip :id="idea.path" />
          <IncubatedIdeasScore :score="idea.score" />
        </div>
        <p class="idea-dialog__idea">{{ idea.idea }}</p>

        <LoadingState v-if="status === 'loading'" variant="block" label="Abriendo la evaluación…" />
        <LoadError v-else-if="status === 'error'" @retry="load" />

        <template v-else-if="detail">
          <VAlert v-if="detail.site?.status === 'up'" type="info" variant="tonal" density="compact">
            Su sitio respondía el {{ formatIsoDay(detail.site.checkedAt) }}: puede seguir activo.
            Escribiles antes de empezar.
          </VAlert>
          <section v-for="block in blocks" :key="block.title">
            <h3 class="idea-dialog__title">
              <VIcon :icon="block.icon" size="20" color="primary" aria-hidden="true" />
              {{ block.title }}
            </h3>
            <p>{{ block.text }}</p>
          </section>
          <section>
            <h3 class="idea-dialog__title">
              <VIcon icon="mdi-tune-variant" size="20" color="primary" aria-hidden="true" />
              Las notas
            </h3>
            <IncubatedIdeasNotes :scores="detail.scores" />
          </section>
          <p class="idea-dialog__origin">
            {{ IDEA_SOURCE[detail.source].state
            }}<template v-if="detail.startYear"> (empezó en {{ detail.startYear }})</template>.
            Evaluada por una IA el {{ formatIsoDay(detail.evaluatedAt) }} a partir de su ficha
            pública.
          </p>
        </template>
      </VCardText>
      <VCardActions v-if="detail" class="cu-actions pa-4">
        <VBtn
          color="primary"
          variant="flat"
          :prepend-icon="copied ? 'mdi-check' : 'mdi-content-copy'"
          @click="copyBrief"
        >
          {{ copied ? 'Copiada' : 'Copiar para mi IA' }}
        </VBtn>
        <VBtn
          variant="text"
          color="link"
          :href="detail.url"
          target="_blank"
          rel="noopener noreferrer nofollow"
          append-icon="mdi-open-in-new"
        >
          Ficha oficial
        </VBtn>
      </VCardActions>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { formatIsoDay } from '~/utils/format'
import { IDEA_SOURCE, ideaBrief, type IdeaDetail, type IdeaRow } from '~/utils/ideaEvaluation'

const props = defineProps<{
  idea: IdeaRow | null
  /** The evaluations the page already has. */
  loaded: readonly IdeaDetail[]
}>()
const open = defineModel<boolean>('open', { default: false })

const { smAndDown } = useDisplay()
const titleId = useId()
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)

const cache = new Map<string, IdeaDetail>()
const detail = ref<IdeaDetail | null>(null)
const status = ref<'ready' | 'loading' | 'error'>('ready')
const copied = ref(false)

async function load() {
  const key = props.idea?.key
  if (!key) return
  copied.value = false
  detail.value = props.loaded.find(item => item.key === key) ?? cache.get(key) ?? null
  status.value = detail.value ? 'ready' : 'loading'
  if (detail.value) return
  try {
    const fetched = await $fetch<IdeaDetail>(`/api/incubadoras/ideas/${encodeURIComponent(key)}`)
    cache.set(key, fetched)
    // Another idea may have been opened while this one was on its way.
    if (props.idea?.key !== key) return
    detail.value = fetched
    status.value = 'ready'
  } catch {
    if (props.idea?.key === key) status.value = 'error'
  }
}
watch(
  () => open.value && props.idea?.key,
  opened => opened && load()
)

const blocks = computed(() =>
  detail.value
    ? [
        {
          title: 'Quién lo pagaría',
          icon: 'mdi-account-cash-outline',
          text: detail.value.payer,
        },
        { title: 'Qué cambió', icon: 'mdi-robot-outline', text: detail.value.whyNow },
        {
          title: 'La primera versión',
          icon: 'mdi-hammer-wrench',
          text: detail.value.firstVersion,
        },
        {
          title: 'Lo que la IA no resuelve',
          icon: 'mdi-alert-circle-outline',
          text: detail.value.hardPart,
        },
        {
          title: 'La prueba, antes de construir',
          icon: 'mdi-flask-outline',
          text: detail.value.cheapTest,
        },
      ]
    : []
)

async function copyBrief() {
  if (!detail.value) return
  try {
    await navigator.clipboard.writeText(ideaBrief(detail.value))
    copied.value = true
  } catch {
    // Without clipboard permission the texts stay on screen, ready to select.
  }
}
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
.idea-dialog__title {
  display: flex;
  align-items: center;
  gap: var(--cu-space-2);
  margin: 0 0 var(--cu-space-1);
  font-size: var(--cu-font-body);
  font-weight: 700;
}
.idea-dialog__origin {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
</style>
