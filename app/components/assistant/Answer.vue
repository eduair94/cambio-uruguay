<!-- An answer: its text, the cards of what it found, and what can be done with it. -->
<template>
  <div class="turn-body">
    <!-- eslint-disable-next-line vue/no-v-html -- renderChatMarkdown drops raw HTML and non-http links -->
    <div class="answer cu-mobile-cards" v-html="html" />
    <p v-if="saved && answer.families?.length" class="read-at" data-testid="assistant-read-at">
      <VIcon icon="mdi-clock-outline" size="16" aria-hidden="true" />
      {{ t('readAt', { date: readAt }) }}
    </p>
    <AssistantBlocks v-if="answer.blocks?.length" :blocks="answer.blocks" class="mt-4" />
    <div class="turn-actions">
      <VBtn
        size="small"
        variant="text"
        :prepend-icon="copied ? 'mdi-check' : 'mdi-content-copy'"
        @click="copy"
      >
        {{ copied ? 'Copiado' : 'Copiar' }}
      </VBtn>
      <span v-if="answer.families?.length" class="consulted">
        Consultó
        <VIcon
          v-for="family in answer.families"
          :key="family"
          :icon="FAMILY_ICON[family]"
          size="16"
          :aria-label="FAMILY_LABEL[family]"
          :title="FAMILY_LABEL[family]"
        />
      </span>
    </div>
    <div v-if="canFollow && answer.followUps?.length" class="follow-ups">
      <VBtn
        v-for="question in answer.followUps"
        :key="question"
        variant="outlined"
        color="link"
        rounded="pill"
        append-icon="mdi-arrow-right"
        class="text-none"
        @click="emit('ask', question)"
      >
        {{ question }}
      </VBtn>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ChatAnswer } from '~/utils/assistantChats'
import { renderChatMarkdown, withoutDeadLinks } from '~/utils/chatMarkdown'
import { FAMILY_ICON, type ToolFamily } from '~/utils/chatResults'
import { dateLocale, formatSiteDateTime } from '~/utils/format'

const props = defineProps<{
  answer: ChatAnswer
  /** From a saved conversation: its prices are of the day it was read, and it says which. */
  saved: boolean
  /** The last answer of a chat that is waiting for the next question. */
  canFollow: boolean
}>()
const emit = defineEmits<{ ask: [question: string]; error: [message: string] }>()

const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: { readAt: 'Datos leídos el {date}: los precios y los avisos pueden haber cambiado.' },
    en: { readAt: 'Data read on {date}: prices and listings may have changed.' },
    pt: { readAt: 'Dados lidos em {date}: os preços e os anúncios podem ter mudado.' },
  },
})

const FAMILY_LABEL: Record<ToolFamily, string> = {
  alquileres: 'alquileres',
  autos: 'autos',
  computadoras: 'computadoras',
  productos: 'productos',
  cambio: 'cotizaciones',
  sitio: 'guías del sitio',
  internet: 'internet',
}

const router = useRouter()
const text = computed(() =>
  withoutDeadLinks(props.answer.text, path => router.resolve(path).matched.length > 0)
)
const html = computed(() => renderChatMarkdown(text.value))
const readAt = computed(() =>
  formatSiteDateTime(props.answer.at, dateLocale(locale.value), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
)

const copied = ref(false)
async function copy() {
  try {
    await navigator.clipboard.writeText(text.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    emit('error', 'No se pudo copiar; seleccioná el texto y copialo a mano.')
  }
}
</script>

<style scoped>
.turn-body {
  flex: 1;
  min-width: 0;
  padding-top: 4px;
}
.answer {
  font-size: 0.95rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.answer :deep(p) {
  margin: 0 0 8px;
}
.answer :deep(p:last-child) {
  margin-bottom: 0;
}
.answer :deep(ul),
.answer :deep(ol) {
  margin: 0 0 8px;
  padding-left: 1.2rem;
}
.answer :deep(li + li) {
  margin-top: 4px;
}
.answer :deep(h3),
.answer :deep(h4) {
  margin: 16px 0 4px;
  font-size: 1rem;
  font-weight: 700;
}
/* On a phone the rows stack (`cu-mobile-cards`); from 600px the table has its columns. */
.answer :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 8px;
  font-variant-numeric: tabular-nums;
}
.answer :deep(th),
.answer :deep(td) {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding: 4px 8px;
}
.answer :deep(a) {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
}
.turn-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.consulted {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.follow-ups {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.read-at {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 8px 0 0;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
@media (max-width: 599.98px) {
  .turn-body {
    padding-top: 0;
  }
}
</style>
