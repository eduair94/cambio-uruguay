<template>
  <ContentPage :page="PUBLIC_CALLS_PAGE" share>
    <template v-if="stats.length" #after><StatRow :stats="stats" /></template>

    <LoadError v-if="!data.calls.length" class="cu-gap-below" @retry="refresh()" />
    <PageSection
      v-else
      id="abiertos"
      title="Los que están abiertos hoy"
      intro="Tocá uno para ver qué pide, con las palabras del llamado, y cómo anotarte."
      free
    >
      <PublicCallsDirectory :calls="data.calls" :today="data.today" />
      <template v-if="data.teaching" #note>
        Hay {{ data.teaching }} llamados docentes más, casi todos universitarios, que no están en
        esta lista. Se ven en
        <!-- eslint-disable-next-line vue/max-attributes-per-line -->
        <a href="https://www.uruguayconcursa.gub.uy/" target="_blank" rel="noopener noreferrer"
          >Uruguay Concursa</a
        >.
      </template>
    </PageSection>

    <PageSection
      id="como-anotarse"
      title="Si es tu primera vez"
      intro="Una hora la primera vez; después, cinco minutos por llamado."
    >
      <StepList :steps="PUBLIC_CALLS_STEPS" title-tag="h3" />
      <KeyNote icon="mdi-timer-sand" label="No es para salir del apuro">
        Un concurso puede tardar meses. Anotate a todos los que puedas y seguí buscando:
        <NuxtLink :to="localePath('/conseguir-trabajo-uruguay')"
          >acá está el plan según cuánto tiempo tengas</NuxtLink
        >.
      </KeyNote>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { formatSiteDateTime } from '~/utils/format'
import { CALLS_EMPTY, NO_CALL_FILTERS, WITHOUT_TITLE, filterCalls } from '~/utils/publicCalls'
import { PUBLIC_CALLS_PAGE, PUBLIC_CALLS_STEPS } from '~/utils/publicCallsPage'

const localePath = useLocalePath()
const { data, refresh } = await useFetch('/api/llamados', { default: () => CALLS_EMPTY })

const stats = computed(() => {
  const { calls, checkedAt } = data.value
  if (!calls.length) return []
  const withoutTitle = filterCalls(calls, { ...NO_CALL_FILTERS, studies: WITHOUT_TITLE })
  return [
    {
      label: 'Llamados abiertos',
      value: String(calls.length),
      note: checkedAt
        ? `leídos el ${formatSiteDateTime(checkedAt, 'es-UY', { day: 'numeric', month: 'long' })}`
        : undefined,
    },
    {
      label: 'Sin título ni curso',
      value: String(withoutTitle.length),
      note: 'hasta bachillerato, o sin decirlo',
    },
  ]
})
</script>
