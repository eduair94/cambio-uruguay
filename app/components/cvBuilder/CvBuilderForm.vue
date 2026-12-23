<!-- The questions of the CV, in the order they are read on it. -->
<template>
  <div class="cv-form">
    <section class="cv-form__block" aria-labelledby="cv-datos">
      <h3 id="cv-datos" class="cu-block-title">Tus datos</h3>
      <div class="cv-form__fields">
        <VTextField
          v-model="cv.name"
          label="Nombre y apellido"
          autocomplete="name"
          v-bind="field"
        />
        <VTextField
          v-model="cv.phone"
          label="Teléfono"
          type="tel"
          autocomplete="tel"
          v-bind="field"
        />
        <VTextField
          v-model="cv.email"
          label="Correo"
          type="email"
          autocomplete="email"
          v-bind="field"
        />
        <VTextField
          v-model="cv.place"
          label="Barrio o ciudad"
          placeholder="Unión, Montevideo"
          v-bind="field"
        />
      </div>
      <p class="cv-form__hint">
        No hace falta la dirección, la cédula, la edad ni el estado civil. Te los piden al
        contratarte.
      </p>
    </section>

    <section class="cv-form__block" aria-labelledby="cv-puesto">
      <h3 id="cv-puesto" class="cu-block-title">Para qué puesto</h3>
      <VCombobox
        v-model="target"
        label="Puesto que buscás"
        :items="[...CV_TARGETS]"
        placeholder="Elegí uno o escribilo"
        v-bind="field"
      />
      <p class="cv-form__label">Cuándo podés</p>
      <VChipGroup v-model="cv.availability" multiple column selected-class="text-primary">
        <VChip v-for="item in CV_AVAILABILITY" :key="item" :value="item" filter>{{ item }}</VChip>
      </VChipGroup>
      <VSelect v-model="cv.start" label="Desde cuándo" :items="START_ITEMS" v-bind="field" />
    </section>

    <section class="cv-form__block" aria-labelledby="cv-experiencia">
      <h3 id="cv-experiencia" class="cu-block-title">Lo que hiciste</h3>
      <p>
        Cuenta todo: un empleo, las changas, cuidar a tu abuela. Empezá por lo más parecido al
        puesto.
      </p>
      <CvBuilderJob
        v-for="(job, index) in cv.jobs"
        :key="job.id"
        v-model="cv.jobs[index]!"
        @remove="emit('removeJob', job.id)"
      />
      <p class="cv-form__label">
        {{ cv.jobs.length ? 'Sumar otra cosa' : 'Elegí por dónde empezar' }}
      </p>
      <div class="cv-form__kinds">
        <VChip
          v-for="kind in EXPERIENCE_KINDS"
          :key="kind.id"
          tag="button"
          type="button"
          :prepend-icon="kind.icon"
          variant="tonal"
          @click="addJob(kind)"
        >
          {{ kind.label }}
        </VChip>
      </div>
    </section>

    <section class="cv-form__block" aria-labelledby="cv-estudios">
      <h3 id="cv-estudios" class="cu-block-title">Estudios y cursos</h3>
      <div class="cv-form__fields">
        <VCombobox
          v-model="studies"
          label="Hasta dónde llegaste"
          :items="[...CV_STUDIES]"
          v-bind="field"
        />
        <VTextField
          v-model="cv.studiesWhen"
          label="Dónde y cuándo"
          placeholder="Liceo 14, 2019"
          v-bind="field"
        />
      </div>
      <VTextarea
        v-model="cv.courses"
        label="Cursos, uno por renglón"
        rows="2"
        auto-grow
        v-bind="field"
      />
    </section>

    <section class="cv-form__block" aria-labelledby="cv-ademas">
      <h3 id="cv-ademas" class="cu-block-title">Lo que ya tenés</h3>
      <VChipGroup v-model="cv.papers" multiple column selected-class="text-primary">
        <VChip v-for="item in CV_PAPERS" :key="item" :value="item" filter>{{ item }}</VChip>
      </VChipGroup>
      <VTextarea
        v-model="cv.skills"
        label="Qué más sabés hacer, una cosa por renglón"
        placeholder="Planillas de cálculo&#10;Portugués hablado"
        rows="2"
        auto-grow
        v-bind="field"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { VCombobox } from 'vuetify/components/VCombobox'
import {
  CV_AVAILABILITY,
  CV_PAPERS,
  CV_START,
  CV_STUDIES,
  CV_TARGETS,
  EXPERIENCE_KINDS,
  newJob,
  type CvData,
  type ExperienceKind,
} from '~/utils/cvBuilder'

const cv = defineModel<CvData>({ required: true })
const emit = defineEmits<{ removeJob: [id: string] }>()

const START_ITEMS = CV_START.map(value => ({ value, title: value || 'Prefiero no ponerlo' }))
const field = {
  variant: 'outlined',
  hideDetails: true,
  persistentPlaceholder: true,
} as const

/** A combobox emptied with its cross gives `null`. */
const comboText = (name: 'target' | 'studies') =>
  computed<string | null>({
    get: () => cv.value[name] || null,
    set: value => {
      cv.value[name] = value ?? ''
    },
  })
const target = comboText('target')
const studies = comboText('studies')

const addJob = (kind: ExperienceKind) => cv.value.jobs.push(newJob(kind, `job-${Date.now()}`))
</script>

<style scoped>
.cv-form {
  display: grid;
  gap: var(--cu-space-6);
  min-width: 0;
}
.cv-form__block {
  display: grid;
  gap: var(--cu-space-3);
  min-width: 0;
}
.cv-form__block > * {
  margin-block: 0;
}
.cv-form__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: var(--cu-space-3);
}
.cv-form__hint {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-list);
}
.cv-form__label {
  font-weight: 600;
}
.cv-form__kinds {
  display: flex;
  flex-wrap: wrap;
  gap: var(--cu-space-2);
}
</style>
