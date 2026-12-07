<template>
  <div
    v-if="installer?.available.value || installer?.busy.value || help || failed"
    class="pwa-install-action"
  >
    <!-- In a list of links (the footer) it is one more row of that list: an icon, a gap, the
         label in sentence case. A text button there carried its own padding, casing and icon
         offset, and read as out of line with every row around it. -->
    <button
      v-if="row && (installer?.available.value || installer?.busy.value)"
      type="button"
      class="pwa-install-action__row"
      :disabled="installer?.busy.value"
      :aria-busy="installer?.busy.value"
      data-testid="pwa-install-action"
      :aria-expanded="help"
      :aria-controls="help ? helpId : undefined"
      @click="install"
    >
      <VIcon size="18" aria-hidden="true">mdi-cellphone-arrow-down</VIcon>
      {{ t('action') }}
    </button>
    <VBtn
      v-else-if="installer?.available.value || installer?.busy.value"
      variant="text"
      class="cu-btn-flush"
      prepend-icon="mdi-cellphone-arrow-down"
      :loading="installer?.busy.value"
      data-testid="pwa-install-action"
      :aria-expanded="help"
      :aria-controls="help ? helpId : undefined"
      @click="install"
      >{{ t('action') }}</VBtn
    >
    <p v-if="help" :id="helpId" role="status">{{ t('ios') }}</p>
    <p v-if="failed" role="status">{{ t('failed') }}</p>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  /** One row of a list of links (icon + label) instead of a text button. */
  row?: boolean
}>()

const installer = useNuxtApp().$pwaInstall
const help = ref(false)
const failed = ref(false)
const helpId = useId()
const { t } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      action: 'Instalar en este dispositivo',
      ios: 'En Safari, abrí Compartir y elegí “Agregar a pantalla de inicio”. Después, abrí Cambio Uruguay desde ese acceso. También podés seguir usando la web sin instalarla.',
      failed:
        'No se pudo abrir la instalación. Podés usar la opción de instalar o agregar a la pantalla de inicio del menú del navegador.',
    },
    en: {
      action: 'Install on this device',
      ios: 'In Safari, open Share and choose “Add to Home Screen”. Then open Cambio Uruguay from that shortcut. You can also keep using the website without installing it.',
      failed:
        'Installation could not be opened. You can use the install or add to Home Screen option in your browser menu.',
    },
    pt: {
      action: 'Instalar neste dispositivo',
      ios: 'No Safari, abra Compartilhar e escolha “Adicionar à Tela de Início”. Depois, abra o Cambio Uruguay por esse atalho. Você também pode continuar usando o site sem instalar.',
      failed:
        'Não foi possível abrir a instalação. Use a opção de instalar ou adicionar à tela de início no menu do navegador.',
    },
  },
})
async function install() {
  failed.value = false
  try {
    const result = await installer?.install()
    help.value = result === 'instructions'
  } catch {
    failed.value = true
  }
}
</script>

<style scoped>
.pwa-install-action {
  max-width: 38rem;
}
.pwa-install-action :deep(.v-btn) {
  min-height: 44px;
  max-width: 100%;
  height: auto;
  white-space: normal;
  text-align: start;
}
.pwa-install-action :deep(.v-btn__content) {
  white-space: normal;
}
.pwa-install-action__row {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.pwa-install-action__row:hover {
  text-decoration: var(--cu-link-hover, underline);
}
.pwa-install-action__row:disabled {
  cursor: progress;
  opacity: 0.7;
}
.pwa-install-action p {
  margin: 8px 0 0;
  font-size: 0.875rem;
  line-height: 1.5;
}
</style>
