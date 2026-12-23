<!-- «Tu búsqueda»: where the reader applied, since when and what happened. Kept in this browser. -->
<template>
  <div class="job-tracker" data-clarity-mask="true">
    <LoadingState v-if="!ready" variant="block" label="Abriendo tu lista…" />
    <template v-else>
      <form class="job-tracker__add" @submit.prevent="addOwn">
        <VTextField
          v-model="name"
          label="Anotar otro lugar"
          placeholder="Panadería de la esquina"
          variant="outlined"
          density="comfortable"
          maxlength="120"
          persistent-placeholder
          hide-details
        />
        <VBtn type="submit" color="primary" variant="tonal" :disabled="!name.trim()">Anotar</VBtn>
      </form>

      <p v-if="!entries.length" class="job-tracker__empty">
        Todavía no anotaste ninguno. Los que marques en
        <NuxtLink :to="localePath('/donde-dejar-el-curriculum-uruguay')">las empresas</NuxtLink> o
        en <NuxtLink :to="localePath('/llamados-publicos-uruguay')">los llamados</NuxtLink> aparecen
        acá solos.
      </p>
      <template v-else>
        <p class="job-tracker__summary">{{ summary }}</p>
        <ul class="job-tracker__list cu-list-reset">
          <li v-for="entry in entries" :key="entry.id" class="job-tracker__row">
            <div class="job-tracker__what">
              <a v-if="entry.href" :href="entry.href" target="_blank" rel="noopener noreferrer">{{
                entry.name
              }}</a>
              <span v-else>{{ entry.name }}</span>
              <span class="job-tracker__when">
                {{ sinceText(entry.on, today) }}
                <template v-if="needsFollowUp(entry, today)">
                  · <a href="#contactos">es momento de insistir</a>
                </template>
              </span>
            </div>
            <VSelect
              :model-value="entry.status"
              :items="[...JOB_STATUSES]"
              :aria-label="`Cómo va: ${entry.name}`"
              variant="outlined"
              density="compact"
              hide-details
              class="job-tracker__status"
              @update:model-value="setStatus(entry.id, $event)"
            />
            <RemoveBtn :label="`Sacar ${entry.name}`" @click="drop(entry)" />
          </li>
        </ul>
      </template>
      <p class="job-tracker__note">
        {{
          storageFailed
            ? 'Tu navegador no deja guardar: la lista se pierde al cerrar la página.'
            : 'Queda guardado sólo en este navegador.'
        }}
      </p>
    </template>
    <UndoSnackbar :undo="undo" />
  </div>
</template>

<script setup lang="ts">
import {
  JOB_STATUSES,
  needsFollowUp,
  ownEntryId,
  sinceText,
  tally,
  type JobEntry,
} from '~/utils/jobTracker'

const localePath = useLocalePath()
const { entries, ready, storageFailed, today, add, remove, restore, setStatus } = useJobTracker()

const name = ref('')
function addOwn() {
  const text = name.value.trim()
  if (!text) return
  add({ id: ownEntryId(text), name: text, href: '' })
  name.value = ''
}

const undo = useUndo()
function drop(entry: JobEntry) {
  const previous = entries.value
  remove(entry.id)
  undo.offer({ text: 'Lo sacaste de la lista', undo: () => restore(previous) })
}

const summary = computed(() => {
  const { sent, answered, interviews, followUps } = tally(entries.value, today.value)
  const parts = [`${sent} ${sent === 1 ? 'mandado' : 'mandados'}`]
  if (answered) parts.push(`${answered} ${answered === 1 ? 'respuesta' : 'respuestas'}`)
  if (interviews) parts.push(`${interviews} ${interviews === 1 ? 'entrevista' : 'entrevistas'}`)
  if (followUps) parts.push(`${followUps} para insistir`)
  return parts.join(' · ')
})
</script>

<style scoped>
.job-tracker {
  display: grid;
  gap: var(--cu-space-4);
}
.job-tracker p {
  margin: 0;
}
.job-tracker__add {
  display: flex;
  align-items: center;
  gap: var(--cu-space-3);
}
.job-tracker__summary {
  font-weight: 600;
}
.job-tracker__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 200px auto;
  align-items: center;
  gap: var(--cu-space-3);
  padding-block: var(--cu-space-3);
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.job-tracker__what {
  display: grid;
  overflow-wrap: anywhere;
}
.job-tracker__when,
.job-tracker__note {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
@media (max-width: 599px) {
  .job-tracker__row {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .job-tracker__what {
    grid-column: 1 / -1;
  }
}
</style>
