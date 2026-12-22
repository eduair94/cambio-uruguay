<!-- Not connected yet: one button, and the visitor's own Gemini key folded under it. -->
<template>
  <div class="connect">
    <div v-if="pendingPrompt" class="pending mb-4" data-testid="assistant-pending-prompt">
      <div class="text-caption text-medium-emphasis mb-1">
        Tu pregunta, lista para enviar apenas entres:
      </div>
      <p class="text-body-2 mb-0">«{{ pendingPrompt }}»</p>
    </div>
    <div class="text-center py-2">
      <VBtn
        size="x-large"
        color="primary"
        prepend-icon="mdi-chat-processing-outline"
        :loading="starting"
        @click="emit('start')"
      >
        {{ resuming ? 'Entrar para seguir' : 'Empezar' }}
      </VBtn>
      <p class="text-body-2 text-medium-emphasis mt-3 mb-0 mx-auto" style="max-width: 46ch">
        Se abre una ventanita para entrar con tu cuenta de Google, Microsoft o Apple. Es gratis y no
        tenés que copiar ninguna clave.
      </p>
    </div>

    <VExpansionPanels variant="accordion" class="mt-4">
      <VExpansionPanel>
        <VExpansionPanelTitle class="text-body-2"
          >¿Preferís usar tu propia clave de Gemini?</VExpansionPanelTitle
        >
        <VExpansionPanelText>
          <StepList class="mb-3">
            <StepListItem :n="1" class="text-body-2">
              Entrá a
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                class="cu-link"
                >Google AI Studio</a
              >
              y tocá «Create API key» (gratis, sin tarjeta).
            </StepListItem>
            <StepListItem :n="2" class="text-body-2">Copiala y pegala acá.</StepListItem>
          </StepList>
          <form
            class="d-flex flex-column ga-2"
            @submit.prevent="emit('gemini', secret.trim(), remember)"
          >
            <VTextField
              v-model="secret"
              label="Clave de Gemini"
              type="password"
              autocomplete="off"
              hide-details
            />
            <VCheckbox
              v-model="remember"
              label="Recordarla en este navegador"
              density="compact"
              hide-details
            />
            <div>
              <VBtn
                type="submit"
                variant="tonal"
                :loading="connectingKey"
                :disabled="secret.trim().length < 20"
              >
                Usar mi clave
              </VBtn>
            </div>
          </form>
        </VExpansionPanelText>
      </VExpansionPanel>
    </VExpansionPanels>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  /** A question waiting to be sent as soon as the chat connects. */
  pendingPrompt: string
  /** A saved conversation is on screen: the button says what it is for. */
  resuming: boolean
  starting: boolean
  connectingKey: boolean
}>()
const emit = defineEmits<{ start: []; gemini: [secret: string, remember: boolean] }>()
const secret = ref('')
const remember = ref(true)
</script>

<style scoped>
.pending {
  background: rgba(var(--v-theme-primary), 0.08);
  border-radius: 8px;
  padding: 12px 16px;
  overflow-wrap: anywhere;
}
</style>
