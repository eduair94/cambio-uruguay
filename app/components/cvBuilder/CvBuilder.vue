<!--
  The CV builder: the questions on one side and the sheet on the other. On a phone the sheet goes under
  the form, with the download. Everything typed is masked in session recordings.
-->
<template>
  <div class="cv-builder" data-clarity-mask="true">
    <CvBuilderForm v-model="cv" @remove-job="removeJob" />

    <aside class="cv-builder__side" aria-label="Tu currículum">
      <CvBuilderSheet :sheet="sheet" />
      <VAlert
        v-if="issues.length"
        type="info"
        variant="tonal"
        density="compact"
        title="Antes de mandarlo"
      >
        <ul class="cv-builder__issues">
          <li v-for="issue in issues" :key="issue.id">{{ issue.text }}</li>
        </ul>
      </VAlert>
      <div class="cu-actions">
        <VBtn
          color="primary"
          variant="flat"
          prepend-icon="mdi-download"
          :disabled="!ready || isCvEmpty(cv)"
          @click="download"
        >
          Bajar el PDF
        </VBtn>
        <VBtn
          color="link"
          variant="text"
          :prepend-icon="copied ? 'mdi-check' : 'mdi-content-copy'"
          :disabled="!ready || isCvEmpty(cv)"
          @click="copy"
        >
          {{ copied ? 'Copiado' : 'Copiar como texto' }}
        </VBtn>
      </div>
      <p class="cv-builder__privacy">
        {{
          storageFailed
            ? 'Tu navegador no deja guardar: bajalo antes de cerrar la página.'
            : 'Se guarda sólo en este navegador. Nadie más lo ve, tampoco nosotros.'
        }}
      </p>
      <VBtn
        v-if="ready && !isCvEmpty(cv)"
        color="danger-ink"
        variant="text"
        prepend-icon="mdi-trash-can-outline"
        class="cv-builder__clear"
        @click="clear"
      >
        Borrar mis datos de este navegador
      </VBtn>
    </aside>
    <UndoSnackbar :undo="undo" />
  </div>
</template>

<script setup lang="ts">
import { cvIssues, cvSheet, cvText, emptyCv, isCvEmpty } from '~/utils/cvBuilder'

const { cv, ready, storageFailed, download } = useCvBuilder()
const sheet = computed(() => cvSheet(cv.value))
/** An empty form is not «wrong» yet: the list starts with the first thing written. */
const issues = computed(() => (isCvEmpty(cv.value) ? [] : cvIssues(cv.value)))

const undo = useUndo()
function change(text: string, next: typeof cv.value) {
  const previous = cv.value
  cv.value = next
  undo.offer({ text, undo: () => (cv.value = previous) })
}
const removeJob = (id: string) =>
  change('Lo sacaste del currículum', {
    ...cv.value,
    jobs: cv.value.jobs.filter(job => job.id !== id),
  })
const clear = () => change('Datos borrados', emptyCv())

const copied = ref(false)
async function copy() {
  try {
    await navigator.clipboard.writeText(cvText(sheet.value))
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    /* sin permiso del navegador: queda el PDF */
  }
}
</script>

<style scoped>
.cv-builder {
  display: grid;
  gap: var(--cu-space-5);
  align-items: start;
}
@media (min-width: 960px) {
  .cv-builder {
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  }
  .cv-builder__side {
    position: sticky;
    top: var(--cu-anchor-offset);
  }
}
.cv-builder__side {
  display: grid;
  gap: var(--cu-space-3);
  min-width: 0;
}
.cv-builder__issues {
  margin: 0;
  padding-left: 1.1em;
}
.cv-builder__privacy {
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
.cv-builder__clear {
  justify-self: start;
}
</style>
