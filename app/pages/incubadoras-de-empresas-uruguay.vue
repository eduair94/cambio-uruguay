<template>
  <ContentPage :page="STARTUP_INCUBATORS_PAGE">
    <template #lead>
      Una incubadora acompaña a un equipo que arranca con mentores, contactos y un lugar para
      trabajar. Hoy
      <strong>{{ OPEN_INCUBATORS.length }} reciben proyectos</strong>, las de las universidades son
      gratis y varias te aceptan con la idea sola. La plata no la ponen ellas: sale de tres fondos
      públicos que no se devuelven.
    </template>
    <template #after>
      <StatRow :stats="stats" />
    </template>

    <KeyNote icon="mdi-key-outline" label="Lo que más vale de una incubadora" class="cu-gap-below">
      Para pedir los dos primeros fondos necesitás que una institución patrocinadora presente tu
      proyecto, y varias incubadoras lo son. Preguntalo antes que cualquier otra cosa.
    </KeyNote>

    <PageSection
      id="con-una-idea"
      title="Si tenés sólo la idea"
      intro="Cuatro te reciben sin nada construido. Tres son de universidades, y ahí mirá primero si piden que alguien del equipo sea de la casa."
      free
    >
      <StartupIncubatorsCards :incubators="INCUBATORS_FROM_IDEA" />
    </PageSection>

    <PageSection
      id="con-un-prototipo"
      title="Si ya tenés un prototipo o clientes"
      intro="Estas piden algo hecho o una idea ya probada con gente de verdad."
      free
    >
      <StartupIncubatorsCards :incubators="INCUBATORS_WITH_PRODUCT" />
      <template #note>
        En las listas vas a ver otras. Da Vinci Labs, Khem, Rabbit y Salto Innova patrocinaron
        proyectos ante ANDE o ANII en 2026, pero no publican cómo se entra a incubarse: hay que
        escribirles. Sinergia hoy ofrece oficinas y cowork, no incubación.
      </template>
    </PageSection>

    <PageSection
      id="fondos"
      title="La plata que no se devuelve"
      intro="Tres fondos públicos, en el orden en que se suelen usar. Ninguno es un préstamo."
    >
      <FactTable :headers="FUND_HEADERS" :items="STARTUP_FUNDS" caption="Fondos para emprender">
        <template #item.name="{ item }">
          <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.name }}</a>
        </template>
      </FactTable>
      <template #note>
        Hay un cuarto, la coinversión de ANII y Uruguay Innovation Hub, pero lo pide el inversor y
        es para empresas que ya venden: no es para arrancar.
      </template>
    </PageSection>

    <PageSection
      id="como-se-entra"
      title="Cómo se entra, paso a paso"
      intro="Del formulario al primer fondo. Los nombres cambian de una incubadora a otra; el camino, poco."
    >
      <StepList :steps="INCUBATION_STEPS" title-tag="h3" />
    </PageSection>

    <PageSection
      id="antes-de-firmar"
      title="Qué preguntar antes de firmar"
      intro="Cuatro preguntas que sus páginas casi nunca contestan."
      free
    >
      <ul class="incubation-questions cu-list-reset">
        <li v-for="item in INCUBATION_QUESTIONS" :key="item.title">
          <SurfaceCard stretch padding="compact">
            <h3 class="incubation-questions__title">{{ item.title }}</h3>
            <p>{{ item.text }}</p>
          </SurfaceCard>
        </li>
      </ul>
    </PageSection>

    <div class="cu-callout pa-4 pa-md-5 cu-gap-below">
      <h2 class="cu-block-title mb-1">¿Querés emprender y te falta la idea?</h2>
      <p class="mb-3">
        Evaluamos más de cien proyectos uruguayos que se detuvieron y separamos los que hoy puede
        probar una persona con ayuda de la IA.
      </p>
      <VBtn
        color="primary"
        variant="flat"
        class="cu-cta-btn"
        :to="localePath('/ideas-de-negocio-para-retomar-uruguay')"
      >
        Ver las ideas para retomar
      </VBtn>
    </div>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  INCUBATION_QUESTIONS,
  INCUBATION_STEPS,
  INCUBATORS_FROM_IDEA,
  INCUBATORS_WITH_PRODUCT,
  OPEN_INCUBATORS,
  STARTUP_FUNDS,
  STARTUP_INCUBATORS_PAGE,
} from '~/utils/startupIncubators'

const localePath = useLocalePath()

const stats = STARTUP_FUNDS.map(({ name, amount, state }) => ({
  label: name,
  value: amount,
  note: state,
}))

const FUND_HEADERS = [
  { key: 'name', title: 'Fondo' },
  { key: 'stage', title: 'Para qué', prose: true },
  { key: 'amount', title: 'Hasta', align: 'end' as const },
  { key: 'share', title: 'Qué ponés vos', prose: true },
  { key: 'sponsor', title: 'Patrocinador' },
]
</script>

<style scoped>
.incubation-questions {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: var(--cu-space-4);
}
.incubation-questions__title {
  margin-bottom: var(--cu-space-2);
  font-size: var(--cu-font-body);
  font-weight: 700;
}
</style>
