<!--
  One call, whole: what it asks with the sentence that says it, the text of the portal and how to apply.
  The card already brought the summary, so the popup opens at once and asks for the rest.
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
    <VCard v-if="call">
      <DialogHeader
        icon="mdi-bullhorn-outline"
        :title="call.title"
        :title-id="titleId"
        close-label="Cerrar"
        @close="open = false"
      />
      <VCardText class="call-dialog">
        <div>
          <p class="call-dialog__employer">{{ call.employer }}</p>
          <p>
            {{ closingText(call.closesOn, today) }}: el {{ formatIsoDay(call.closesOn)
            }}<template v-if="call.opensOn > today">
              (abre el {{ formatIsoDay(call.opensOn) }})</template
            >.
          </p>
        </div>
        <p v-if="call.summary">{{ call.summary }}</p>

        <LoadingState v-if="status === 'loading'" variant="block" label="Abriendo el llamado…" />
        <LoadError v-else-if="status === 'error'" @retry="load" />
        <template v-else-if="detail">
          <section v-if="detail.proofs.length">
            <h3 class="call-dialog__title">Qué pide, con sus palabras</h3>
            <dl class="call-dialog__proofs">
              <div v-for="proof in detail.proofs" :key="proof.label">
                <dt>{{ proof.label }}</dt>
                <dd>«{{ proof.quote }}»</dd>
              </div>
            </dl>
          </section>
          <VAlert
            v-if="!detail.studies || detail.studiesByTitle"
            type="info"
            variant="tonal"
            density="compact"
          >
            El texto del portal no dice qué estudios piden. Está en las bases, que se bajan de la
            ficha oficial.
          </VAlert>
          <section>
            <h3 class="call-dialog__title">Cómo anotarte</h3>
            <p v-if="detail.applyInPortal">
              En la ficha oficial, con el botón «Postularme» y tu Usuario gub.uy, que es gratis.
              Quedaste anotado recién cuando te llega al correo el número de postulante.
            </p>
            <template v-else>
              <p>Este organismo recibe las postulaciones por su cuenta, no en Uruguay Concursa.</p>
              <p v-if="detail.applyText" class="call-dialog__text">{{ detail.applyText }}</p>
            </template>
          </section>
          <section v-for="block in blocks" :key="block.title">
            <h3 class="call-dialog__title">{{ block.title }}</h3>
            <p class="call-dialog__text">{{ block.text }}</p>
          </section>
          <p class="call-dialog__note">
            Llamado {{ detail.number || detail.id }}. El portal recorta los textos largos: antes de
            anotarte leé las bases en la ficha oficial.
          </p>
        </template>
      </VCardText>
      <VCardActions class="cu-actions pa-4">
        <VBtn
          color="primary"
          variant="flat"
          :href="callUrl(call.id)"
          target="_blank"
          rel="noopener noreferrer"
          append-icon="mdi-open-in-new"
        >
          Ficha oficial
        </VBtn>
        <VBtn
          v-if="detail?.applyUrl"
          color="link"
          variant="text"
          :href="detail.applyUrl"
          target="_blank"
          rel="noopener noreferrer"
          append-icon="mdi-open-in-new"
        >
          Web del organismo
        </VBtn>
        <JobSearchTrackButton
          :id="`llamado:${call.id}`"
          :name="`${call.title} (${call.employer})`.slice(0, 160)"
          :href="callUrl(call.id)"
          label="Ya me anoté"
          done-label="Anotado"
        />
      </VCardActions>
    </VCard>
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { formatIsoDay } from '~/utils/format'
import { callUrl, closingText, type CallDetail, type CallRow } from '~/utils/publicCalls'

const props = defineProps<{ call: CallRow | null; today: string }>()
const open = defineModel<boolean>('open', { default: false })

const { smAndDown } = useDisplay()
const titleId = useId()
useOverlayHistory(open)
const restoreFocus = useReturnFocus(open)

const cache = new Map<string, CallDetail>()
const detail = ref<CallDetail | null>(null)
const status = ref<'ready' | 'loading' | 'error'>('ready')

async function load() {
  const id = props.call?.id
  if (!id) return
  detail.value = cache.get(id) ?? null
  status.value = detail.value ? 'ready' : 'loading'
  if (detail.value) return
  try {
    const fetched = await $fetch<CallDetail>(`/api/llamados/${id}`)
    cache.set(id, fetched)
    // Another call may have been opened while this one was on its way.
    if (props.call?.id !== id) return
    detail.value = fetched
    status.value = 'ready'
  } catch {
    if (props.call?.id === id) status.value = 'error'
  }
}
watch(
  () => open.value && props.call?.id,
  opened => opened && load()
)

const blocks = computed(() => {
  const call = detail.value
  if (!call) return []
  return [
    { title: 'Las tareas', text: call.tasks },
    { title: 'Requisitos y méritos', text: call.requirements },
    { title: 'Lugar y horario', text: [call.place, call.hours].filter(Boolean).join('\n') },
    { title: 'Contrato', text: call.contract },
    { title: 'Sueldo', text: call.payText },
    { title: 'Etapas del concurso', text: call.stages },
  ].filter(block => block.text)
})
</script>

<style scoped>
.call-dialog {
  display: grid;
  gap: var(--cu-space-5);
}
.call-dialog p {
  margin: 0;
  line-height: 1.55;
}
.call-dialog section {
  display: grid;
  gap: var(--cu-space-2);
}
.call-dialog__employer {
  font-weight: 600;
}
.call-dialog__title {
  margin: 0;
  font-size: var(--cu-font-body);
  font-weight: 700;
}
.call-dialog__text {
  overflow-wrap: anywhere;
  white-space: pre-line;
}
.call-dialog__proofs {
  display: grid;
  gap: var(--cu-space-3);
  margin: 0;
}
.call-dialog__proofs dt {
  font-weight: 600;
}
.call-dialog__proofs dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.call-dialog__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
</style>
