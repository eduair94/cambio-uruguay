<!--
  The visitor's conversations with the assistant: open one, give it a name, delete it (with six
  seconds to undo) or delete them all (asked first: that one cannot be undone). The line at the foot
  says where they are kept and for how long.
-->
<template>
  <VDialog
    v-model="open"
    max-width="520"
    scrollable
    :fullscreen="xs"
    :close-on-back="false"
    :transition="xs ? 'dialog-bottom-transition' : 'dialog-transition'"
    :aria-labelledby="titleId"
    data-testid="assistant-chats"
    @after-leave="left"
  >
    <VCard variant="elevated">
      <DialogHeader
        :title="t('title')"
        :title-id="titleId"
        :close-label="t('close')"
        @close="open = false"
      />
      <VCardText class="chats">
        <VBtn
          variant="tonal"
          color="primary"
          prepend-icon="mdi-plus"
          class="chats__new"
          @click="choose('')"
        >
          {{ t('new') }}
        </VBtn>
        <p v-if="!items.length" class="text-body-2 text-medium-emphasis mb-0">{{ t('empty') }}</p>
        <ul v-else ref="list" class="cu-list-reset">
          <template v-for="(item, index) in items" :key="item.id">
            <li v-if="editing === item.id" class="chats__rename">
              <form @submit.prevent="saveName(item.id)" @keydown.esc.stop.prevent="stopEditing">
                <VTextField
                  v-model="name"
                  :label="t('name')"
                  :maxlength="TITLE_MAX"
                  hide-details
                  autofocus
                />
                <div class="chats__rename-actions">
                  <VBtn variant="text" color="link" @click="stopEditing">{{ t('cancel') }}</VBtn>
                  <VBtn type="submit" color="primary" variant="flat" :disabled="!cleanTitle(name)">
                    {{ t('save') }}
                  </VBtn>
                </div>
              </form>
            </li>
            <HistoryRow
              v-else
              :label="item.title"
              :current="item.id === current"
              :open-label="t(item.id === current ? 'openCurrent' : 'open', { title: item.title })"
              :remove-label="t('remove', { title: item.title })"
              testid="assistant-chat-row"
              @open="choose(item.id)"
              @remove="remove(item, index)"
            >
              <template #meta>
                <template v-if="item.id === current">{{ t('current') }} · </template>
                {{ when(item.updatedAt) }}
              </template>
              <template #actions>
                <VBtn
                  icon="mdi-pencil-outline"
                  variant="text"
                  :aria-label="t('rename', { title: item.title })"
                  :title="t('rename', { title: item.title })"
                  @click="edit(item)"
                />
              </template>
            </HistoryRow>
          </template>
        </ul>
        <VAlert v-if="failed" type="warning" variant="tonal" density="compact">{{ failed }}</VAlert>
        <footer class="chats__foot">
          <p class="text-body-2 text-medium-emphasis mb-0" data-testid="assistant-chats-home">
            {{ t(`home.${home}`) }}
            <template v-if="home !== 'nowhere'">{{ t('limits', { n: MAX_CHATS }) }}</template>
          </p>
          <VBtn
            v-if="items.length"
            variant="text"
            color="danger-ink"
            data-testid="assistant-chats-clear"
            @click="confirming = true"
          >
            {{ t('clear') }}
          </VBtn>
        </footer>
      </VCardText>
    </VCard>
  </VDialog>
  <ConfirmRemoveDialog
    v-model="confirming"
    :title="t('clearTitle')"
    :text="t(home === 'account' ? 'clearAccount' : 'clearBrowser')"
    :action="t('clear')"
    :loading="clearing"
    @confirm="clear"
  />
  <UndoSnackbar :undo="undo" testid="assistant-chats-undo" />
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import type { AssistantChats } from '~/utils/assistantChatSync'
import { MAX_CHATS, TITLE_MAX, cleanTitle, type ChatSummary } from '~/utils/assistantChats'
import { dateLocale, siteTimeZone } from '~/utils/format'

const props = defineProps<{
  items: ChatSummary[]
  /** The one on screen. */
  current: string
  home: AssistantChats['home']['value']
  actions: Pick<AssistantChats, 'rename' | 'remove' | 'clear'>
}>()
/** `choose`: the conversation to show, '' for a new one. `chosen`: the popup is gone, write there. */
const emit = defineEmits<{ choose: [id: string]; chosen: [] }>()
const open = defineModel<boolean>({ required: true })

const { xs } = useDisplay()
const titleId = useId()
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)

const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      title: 'Conversaciones',
      close: 'Cerrar',
      new: 'Nueva conversación',
      empty: 'Todavía no hay ninguna. Se guardan solas cuando preguntás algo.',
      open: 'Abrir la conversación {title}',
      openCurrent: 'Volver a la conversación abierta: {title}',
      current: 'Abierta',
      rename: 'Cambiar el nombre de {title}',
      name: 'Nombre de la conversación',
      save: 'Guardar',
      cancel: 'Cancelar',
      remove: 'Borrar la conversación {title}',
      removed: 'Conversación borrada',
      removeFailed: 'No se pudo borrar de tu cuenta. Probá de nuevo.',
      failed: 'No se pudo guardar el cambio. Revisá tu conexión y probá de nuevo.',
      clear: 'Borrar todas',
      clearTitle: '¿Borrar todas las conversaciones?',
      clearBrowser: 'Se borran de este navegador y no se pueden recuperar.',
      clearAccount: 'Se borran de tu cuenta y de todos tus dispositivos. No se pueden recuperar.',
      home: {
        browser: 'Se guardan en este navegador; con tu cuenta, también en tus otros dispositivos.',
        account: 'Se guardan en tu cuenta y las ves en todos tus dispositivos.',
        nowhere: 'Este navegador no permite guardarlas: se pierden al cerrar la página.',
      },
      limits: 'Quedan las {n} más recientes, y las que no usás en seis meses se borran.',
    },
    en: {
      title: 'Conversations',
      close: 'Close',
      new: 'New conversation',
      empty: 'None yet. They are saved on their own when you ask something.',
      open: 'Open the conversation {title}',
      openCurrent: 'Go back to the open conversation: {title}',
      current: 'Open',
      rename: 'Rename {title}',
      name: 'Conversation name',
      save: 'Save',
      cancel: 'Cancel',
      remove: 'Delete the conversation {title}',
      removed: 'Conversation deleted',
      removeFailed: 'It could not be deleted from your account. Try again.',
      failed: 'The change could not be saved. Check your connection and try again.',
      clear: 'Delete all',
      clearTitle: 'Delete all conversations?',
      clearBrowser: 'They are deleted from this browser and cannot be recovered.',
      clearAccount:
        'They are deleted from your account and all your devices. They cannot be recovered.',
      home: {
        browser: 'They are kept in this browser; with your account, on your other devices too.',
        account: 'They are kept in your account, on all your devices.',
        nowhere: 'This browser does not let them be saved: they are lost when you close the page.',
      },
      limits: 'The {n} most recent stay, and the ones unused for six months are deleted.',
    },
    pt: {
      title: 'Conversas',
      close: 'Fechar',
      new: 'Nova conversa',
      empty: 'Ainda não há nenhuma. Elas são salvas sozinhas quando você pergunta algo.',
      open: 'Abrir a conversa {title}',
      openCurrent: 'Voltar à conversa aberta: {title}',
      current: 'Aberta',
      rename: 'Mudar o nome de {title}',
      name: 'Nome da conversa',
      save: 'Salvar',
      cancel: 'Cancelar',
      remove: 'Apagar a conversa {title}',
      removed: 'Conversa apagada',
      removeFailed: 'Não foi possível apagar da sua conta. Tente de novo.',
      failed: 'Não foi possível salvar a mudança. Verifique sua conexão e tente de novo.',
      clear: 'Apagar todas',
      clearTitle: 'Apagar todas as conversas?',
      clearBrowser: 'São apagadas deste navegador e não podem ser recuperadas.',
      clearAccount:
        'São apagadas da sua conta e de todos os seus dispositivos. Não podem ser recuperadas.',
      home: {
        browser: 'Ficam neste navegador; com sua conta, também nos seus outros dispositivos.',
        account: 'Ficam na sua conta e aparecem em todos os seus dispositivos.',
        nowhere: 'Este navegador não permite salvá-las: elas se perdem ao fechar a página.',
      },
      limits: 'Ficam as {n} mais recentes, e as que você não usa em seis meses são apagadas.',
    },
  },
})

const list = ref<HTMLElement | null>(null)
const failed = ref('')
/** Runs a change and says so when it did not happen. */
async function attempt(task: () => Promise<unknown>) {
  failed.value = ''
  try {
    await task()
  } catch {
    failed.value = t('failed')
  }
}

let chosen = false
function choose(id: string) {
  chosen = true
  open.value = false
  emit('choose', id)
}

/** After choosing, the hands go to the box; on a phone that would open the keyboard over the chat. */
function left() {
  if (chosen && !xs.value) emit('chosen')
  else restoreFocus()
  chosen = false
}

/** The hour for today, the date before. */
function when(at: number): string {
  const day = (time: number) =>
    new Date(time).toLocaleDateString(dateLocale(locale.value), {
      day: 'numeric',
      month: 'long',
      timeZone: siteTimeZone(time),
    })
  if (day(at) !== day(Date.now())) return day(at)
  return new Date(at).toLocaleTimeString(dateLocale(locale.value), {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: siteTimeZone(at),
  })
}

// ── Rename ──
const editing = ref('')
const name = ref('')
function edit(item: ChatSummary) {
  editing.value = item.id
  name.value = item.title
}
/** Back to the row's own pencil: the field that had the focus is gone. */
function stopEditing() {
  const index = props.items.findIndex(item => item.id === editing.value)
  editing.value = ''
  nextTick(() => {
    const row = list.value?.children[index]
    row?.querySelector<HTMLElement>('.v-btn--icon')?.focus({ preventScroll: true })
  })
}
async function saveName(id: string) {
  const title = cleanTitle(name.value)
  if (!title) return
  await attempt(() => props.actions.rename(id, title))
  stopEditing()
}

// ── Delete ──
const undo = useUndo()
async function remove(item: ChatSummary, index: number) {
  const wasCurrent = item.id === props.current
  await attempt(async () => {
    const removed = await props.actions.remove(item.id)
    undo.offer({
      text: t('removed'),
      undo: () => {
        void removed.undo().then(() => {
          if (wasCurrent) emit('choose', item.id)
        })
      },
      commit: removed.commit,
      failed: t('removeFailed'),
    })
  })
  // The focus stays where the hand was: on the trash can that took that place, or on the title.
  nextTick(() => {
    const buttons = list.value?.querySelectorAll<HTMLElement>('.cu-remove')
    const next = buttons?.[Math.min(index, buttons.length - 1)]
    const fallback = document.getElementById(titleId)
    ;(next ?? fallback)?.focus({ preventScroll: true })
  })
}

const confirming = ref(false)
const clearing = ref(false)
async function clear() {
  clearing.value = true
  await attempt(() => props.actions.clear())
  clearing.value = false
  confirming.value = false
}
</script>

<style scoped>
.chats {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.chats__new {
  align-self: flex-start;
}
.chats__rename {
  padding: 12px 0;
  border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.chats__rename-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.chats__foot {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
.chats__foot .v-btn {
  margin-inline-start: -16px;
}
</style>
