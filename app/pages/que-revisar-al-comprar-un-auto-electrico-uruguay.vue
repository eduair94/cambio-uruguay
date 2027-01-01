<template>
  <ContentPage :page="ELECTRIC_CAR_CHECKLIST_PAGE">
    <PageSection
      id="lista"
      title="La lista, para ir marcando"
      intro="Cinco momentos, en orden. Elegí qué auto vas a ver y llevala en el celular."
      free
    >
      <VBtnToggle
        v-model="condition"
        mandatory
        color="primary"
        class="cu-btn-grid mb-4"
        aria-label="Qué auto vas a ver"
        data-testid="ev-check-condition"
      >
        <VBtn value="usado">Usado</VBtn>
        <VBtn value="0km">0 km</VBtn>
      </VBtnToggle>
      <TickChecklist
        :groups="groups"
        :all="EV_CHECKLIST"
        :storage-key="EV_CHECKLIST_STORAGE"
        open="mensaje"
        copy-heading="Me falta revisar antes de comprar el auto eléctrico:"
        :path="sharedPath"
      />
    </PageSection>

    <PageSection
      v-if="condition === 'usado'"
      id="bateria"
      title="¿Está bien la batería de ese usado?"
      intro="El vendedor te dice la salud de la batería. Comparala con los kilómetros."
      free
    >
      <ElectricCarChecklistBattery />
      <template #note>
        Los cuatro valores son del club alemán ADAC. Entre uno y otro calculamos en línea recta. Es
        una guía: la garantía de cada marca fija su propio mínimo.
      </template>
    </PageSection>

    <PageSection id="no-senar" title="Cuándo no señarlo todavía">
      <KeyNote icon="mdi-hand-back-right-outline" tone="warning" title="Con una sola, esperá">
        <template #block><BulletList :items="EV_STOP_SIGNS" class="ev-stop-signs" /></template>
      </KeyNote>
    </PageSection>

    <PageSection
      id="en-venta"
      :title="condition === '0km' ? 'Eléctricos 0 km en venta' : 'Eléctricos usados en venta'"
      intro="Abrí la ficha de cada auto: precio contra otros iguales, patente, costo por mes y avisos de retiro."
    >
      <PhotoTiles v-if="tiles?.length" :items="tiles" icon="mdi-car-electric" proper />
      <div class="cu-actions">
        <VBtn color="primary" prepend-icon="mdi-car-electric" :to="localePath(directory)">
          {{ condition === '0km' ? 'Ver los eléctricos 0 km' : 'Ver los eléctricos usados' }}
        </VBtn>
        <VBtn
          variant="tonal"
          color="primary"
          prepend-icon="mdi-compare-horizontal"
          :to="localePath('/comparar-autos-electricos-uruguay')"
        >
          Comparar los más vendidos
        </VBtn>
      </div>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { CARS_NEW_PATH, CARS_PATH, type CarsResponse } from '~/utils/cars'
import {
  ELECTRIC_CAR_CHECKLIST_PAGE,
  EV_CHECKLIST,
  EV_CHECKLIST_STORAGE,
  EV_STOP_SIGNS,
  evChecklistFor,
  evTiles,
} from '~/utils/electricCarChecklist'
import { evChecklistLocation, parseEvCheckCondition } from '~/utils/electricCarChecklistLink'

const route = useRoute()
const router = useRouter()
const localePath = useLocalePath()

// The choice travels in the address: each advert links to the list of its kind of car.
const condition = computed({
  get: () => parseEvCheckCondition(route.query.auto),
  set: value => {
    const { auto: _auto, ...others } = route.query
    void router.replace({
      query: { ...others, ...evChecklistLocation(value).query },
      hash: route.hash,
    })
  },
})
const groups = computed(() => evChecklistFor(condition.value))
/** The copied message opens the same list for whoever gets it. */
const sharedPath = computed(() => router.resolve(evChecklistLocation(condition.value)).fullPath)
const directory = computed(() => ({
  path: condition.value === '0km' ? CARS_NEW_PATH : CARS_PATH,
  query: { fuel: 'electrico' },
}))

/** Without an answer the page stands: the button to the directory is always there. */
const { data: tiles } = await useFetch('/api/cars', {
  query: computed(() => ({
    fuel: 'electrico',
    ...(condition.value === '0km' ? { estado: '0km' } : {}),
  })),
  transform: (answer: CarsResponse) => evTiles(answer.items, path => localePath(path)),
  timeout: 2500,
  retry: 0,
})
</script>

<style scoped>
/* Two columns on a desktop: in one, the right half of the note was empty. */
@media (min-width: 960px) {
  .ev-stop-signs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--cu-space-2) var(--cu-space-6);
  }
  .ev-stop-signs :deep(li) {
    margin-block: 0;
  }
}
</style>
