<template>
  <ContentPage :page="JOB_SEARCH_PAGE" share>
    <template #after>
      <PageJumps :items="JUMPS" />
      <p class="job-hub__help">
        ¿Te quedás sin casa o no das más?
        <NuxtLink :to="localePath('/ayuda-si-te-quedas-sin-techo-uruguay')"
          >Acá hay con quién hablar y a dónde ir hoy</NuxtLink
        >.
      </p>
    </template>

    <PageSection
      id="plan"
      title="Tu plan"
      intro="Cambiá las respuestas y los pasos se reordenan. No se guarda ni se manda nada."
      free
    >
      <JobSearchPlan />
    </PageSection>

    <PageSection
      id="contactos"
      title="El mensaje que más trabajo consigue"
      intro="En los relatos que leímos, un conocido aparece más que cualquier portal. Completá tres datos y mandalo de a uno, no a un grupo."
      free
    >
      <JobSearchMessage />
    </PageSection>

    <PageSection
      id="es-confiable"
      title="¿Es confiable esta oferta?"
      intro="Marcá lo que te haya pasado con el aviso o con quien te escribió."
      free
    >
      <JobSearchOfferCheck />
      <template #note>
        ¿Ya mandaste la foto de la cédula o plata?
        <NuxtLink :to="localePath('/estafas-uruguay')">Qué hacer si te estafaron</NuxtLink>.
      </template>
    </PageSection>

    <PageSection
      id="tu-busqueda"
      title="Tu búsqueda"
      intro="Dónde mandaste, cuándo, y a quién conviene escribirle de nuevo."
      free
    >
      <JobSearchTracker />
    </PageSection>

    <PageSection
      id="entrevista"
      title="Si te llaman: las cinco preguntas que incomodan"
      intro="Contestá corto y volvé a lo que podés hacer desde mañana."
    >
      <FactTable
        :headers="INTERVIEW_HEADERS"
        :items="[...INTERVIEW_ANSWERS]"
        caption="Preguntas de entrevista y cómo contestarlas"
      />
      <p>
        Si te ofrecen «una prueba» sin planilla, no es un regalo que les hacés: el
        <NuxtLink :to="localePath('/guias/periodo-de-prueba-uruguay')">período de prueba</NuxtLink>
        también se paga y se aporta.
      </p>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { INTERVIEW_ANSWERS, JOB_SEARCH_PAGE } from '~/utils/jobSearchPage'

const localePath = useLocalePath()
const JUMPS = [
  { href: '#plan', label: 'Tu plan', icon: 'mdi-format-list-checks' },
  { href: '#contactos', label: 'Mensajes listos', icon: 'mdi-message-text-outline' },
  { href: '#es-confiable', label: '¿Es confiable?', icon: 'mdi-shield-search' },
  { href: '#tu-busqueda', label: 'Tu búsqueda', icon: 'mdi-notebook-outline' },
  { href: '#entrevista', label: 'La entrevista', icon: 'mdi-account-voice' },
]
const INTERVIEW_HEADERS = [
  { key: 'question', title: 'Te preguntan', lead: true },
  { key: 'answer', title: 'Podés contestar', prose: true },
]
</script>

<style scoped>
.job-hub__help {
  margin-top: var(--cu-space-4);
}
</style>
