<!-- Telegram as one row of a `RowList`: linked or not, and the way to change it. -->
<template>
  <RowItem icon="mdi-send" data-testid="telegram-link">
    {{ $t('tg.telegram') }}
    <template #subtitle>{{ t(linked ? 'linked' : 'unlinked') }}</template>
    <template #append>
      <VBtn
        v-if="linked"
        variant="tonal"
        color="danger-ink"
        class="tg-link__action"
        :loading="busy"
        @click="unlink"
      >
        {{ $t('tg.unlink') }}
      </VBtn>
      <VBtn
        v-else
        variant="tonal"
        color="link"
        class="tg-link__action"
        :aria-expanded="open"
        :aria-controls="panelId"
        @click="open = !open"
      >
        {{ t('link') }}
      </VBtn>
    </template>
  </RowItem>
  <li v-if="failed" class="cu-row tg-link__panel">
    <VAlert type="error" density="compact" role="alert">{{ t('failed') }}</VAlert>
  </li>
  <li v-if="open && !linked" :id="panelId" class="cu-row tg-link__panel">
    <p>{{ $t('tg.widgetHint') }}</p>
    <ClientOnly>
      <div ref="tgWidget" class="tg-link__widget" />
    </ClientOnly>
    <VBtn
      v-if="!deepLink"
      variant="text"
      color="link"
      class="cu-btn-flush"
      :loading="busy"
      @click="startLink"
    >
      {{ $t('tg.useCode') }}
    </VBtn>
    <template v-else>
      <VBtn
        :href="deepLink"
        target="_blank"
        rel="noopener noreferrer"
        color="primary"
        prepend-icon="mdi-open-in-new"
      >
        {{ $t('tg.open') }}
      </VBtn>
      <LoadingState :label="$t('tg.waiting')" />
    </template>
  </li>
</template>

<script setup lang="ts">
const emit = defineEmits<{ change: [linked: boolean] }>()
const { authFetch } = useAuthFetch()
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      link: 'Vincular',
      linked: 'Vinculado',
      unlinked: 'Sin vincular',
      failed: 'No pudimos cambiarlo. Probá de nuevo en un rato.',
    },
    en: {
      link: 'Link',
      linked: 'Linked',
      unlinked: 'Not linked',
      failed: 'We could not change it. Please try again shortly.',
    },
    pt: {
      link: 'Vincular',
      linked: 'Vinculado',
      unlinked: 'Não vinculado',
      failed: 'Não conseguimos alterar. Tente novamente em instantes.',
    },
  },
})
const linked = ref(false)
const open = ref(false)
const busy = ref(false)
const failed = ref(false)
const deepLink = ref('')
const panelId = useId()
let poll: ReturnType<typeof setInterval> | null = null

const config = useRuntimeConfig().public as { telegramBotUsername?: string }
const tgWidget = ref<HTMLElement | null>(null)

// Telegram Login Widget: inject the script with our bot + an onauth callback.
function mountWidget() {
  const username = config.telegramBotUsername
  if (!username || !tgWidget.value || tgWidget.value.childElementCount > 0) return
  ;(window as any).onTelegramAuth = async (user: Record<string, unknown>) => {
    try {
      await authFetch('/api/me/telegram/link-widget', { method: 'POST', body: user })
      await refresh()
    } catch {
      /* keep the row unlinked; the user can retry or use the code flow */
    }
  }

  const s = document.createElement('script')
  s.async = true
  s.src = 'https://telegram.org/js/telegram-widget.js?22'
  s.setAttribute('data-telegram-login', username)
  s.setAttribute('data-size', 'large')
  s.setAttribute('data-radius', '8')
  s.setAttribute('data-request-access', 'write')
  s.setAttribute('data-onauth', 'onTelegramAuth(user)')
  tgWidget.value.appendChild(s)
}

async function refresh() {
  const r = await authFetch<{ linked: boolean }>('/api/me/telegram/status').catch(() => ({
    linked: false,
  }))
  linked.value = r.linked
  if (linked.value) stopPolling()
}
function stopPolling() {
  if (poll) clearInterval(poll)
  poll = null
  deepLink.value = ''
  open.value = false
}

async function startLink() {
  busy.value = true
  failed.value = false
  try {
    const r = await authFetch<{ deepLink: string }>('/api/me/telegram/link-code', {
      method: 'POST',
    })
    deepLink.value = r.deepLink
    if (!poll) poll = setInterval(refresh, 3000)
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}

async function unlink() {
  busy.value = true
  failed.value = false
  try {
    await authFetch('/api/me/telegram', { method: 'DELETE' })
    linked.value = false
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}

watch(tgWidget, mountWidget)
watch(linked, value => emit('change', value))

onMounted(refresh)
onBeforeUnmount(() => {
  if (poll) clearInterval(poll)
  if (import.meta.client) delete (window as any).onTelegramAuth
})
</script>

<style scoped>
.tg-link__action {
  min-height: 44px;
  margin-block: -8px;
}
.cu-row.tg-link__panel {
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
}
.tg-link__panel p {
  margin: 0;
  font-size: 0.875rem;
}
.tg-link__widget {
  min-height: 40px;
}
</style>
