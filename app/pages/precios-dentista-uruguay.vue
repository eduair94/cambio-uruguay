<template>
  <ContentPage :page="DENTAL_PRICES_PAGE" :faqs="faqs">
    <template #lead>
      La primera consulta es gratis en la Facultad de Odontología. En un consultorio, la Asociación
      Odontológica Uruguaya (AOU) la pone en <strong>{{ reference('consulta') }}</strong
      >.
      <template v-if="consulta?.max">
        Las clínicas que publican su precio cobran hasta
        <strong>{{ dentalMoney(consulta.max) }}</strong
        >.
      </template>
      Abajo está cada tratamiento y podés
      <a href="#mi-presupuesto">comparar tu presupuesto</a>.
    </template>
    <template #after>
      <p class="mb-4">
        <NuxtLink :to="localePath(DENTAL_DIRECTORY_PATH)" class="cu-icon-link cu-link">
          <VIcon icon="mdi-map-marker-outline" size="18" aria-hidden="true" />
          Dentistas cerca tuyo
        </NuxtLink>
      </p>
      <StatRow :stats="STATS" />
    </template>

    <PageSection
      id="tratamientos"
      title="Cuánto sale cada tratamiento"
      intro="Son tres precios distintos y no los promediamos: el valor que orienta a los odontólogos, el de la Facultad y el que publican las clínicas."
    >
      <VAlert v-if="facultyExpired" type="warning" density="compact">
        La lista de la Facultad era de 2026 y ya venció. Mirá la nueva en su
        <a :href="FACULTY_PATIENTS_URL" target="_blank" rel="noopener">página para pacientes</a>.
      </VAlert>
      <DataTableTools
        :headers="TREATMENT_HEADERS"
        :items="treatmentRows"
        noun="tratamientos"
        noun-gender="m"
        label="los tratamientos"
      >
        <template #item.label="{ item }">
          <strong>{{ item.label }}</strong>
          <span v-if="item.unit" class="dental-small">{{ item.unit }}</span>
        </template>
        <template #item.aou="{ item }">
          <template v-if="item.aou">
            <span>{{ dentalMoney(item.aou.amount) }}</span>
            <span v-if="item.aou.extra" class="dental-small">{{ item.aou.extra }}</span>
          </template>
          <span v-else class="text-medium-emphasis">Sin precio</span>
        </template>
        <template #item.faculty="{ item }">
          <span v-if="item.faculty">{{ dentalMoney(item.faculty.amount, item.currency) }}</span>
          <span v-else class="text-medium-emphasis">Sin precio</span>
        </template>
        <template #item.clinics="{ item }">
          <template v-if="item.range">
            <span v-if="item.range.min !== item.range.max">
              <span>{{ dentalMoney(item.range.min, item.currency) }}</span> a
              <span>{{ dentalMoney(item.range.max, item.currency) }}</span>
            </span>
            <span v-else-if="item.range.from">
              Desde <span>{{ dentalMoney(item.range.min, item.currency) }}</span>
            </span>
            <span v-else>{{ dentalMoney(item.range.min, item.currency) }}</span>
            <span v-if="item.range.count === 1" class="dental-small">una clínica</span>
            <span v-else class="dental-small">{{ item.range.count }} clínicas</span>
          </template>
          <span v-else class="text-medium-emphasis">Ninguna lo publica</span>
        </template>
      </DataTableTools>
      <template #note>
        AOU: valores de agosto de 2026 con IVA, para orientar a los odontólogos. No son
        obligatorios. Facultad: rigen del 1 de enero al 31 de diciembre de 2026. Clínicas: sin
        promociones ni precios por sesión, que están más abajo. Los implantes sin corona se publican
        en dólares y no los pasamos a pesos.
      </template>
    </PageSection>

    <PageSection id="mi-presupuesto">
      <template #title>¿Es caro mi presupuesto?</template>
      <template #intro>
        Elegí cada tratamiento y escribí lo que te pidieron. Te decimos a cuánto está de los precios
        publicados.
      </template>
      <DentistBudgetCheck :published="clinicRows.regular" @report="seed = $event" />
    </PageSection>

    <PageSection
      id="cuanto-pagaste"
      title="Contá cuánto pagaste"
      intro="Pocas clínicas publican sus precios. Lo que pagaste ayuda a otra persona a saber si el suyo es normal."
    >
      <DentistPaidReport :today="today" :seed="seed" />
    </PageSection>

    <PageSection id="clinicas" title="Qué clínicas publican sus precios">
      <template #intro>
        Cada precio lleva el último día que lo vimos en la página de la clínica. No recomendamos
        ninguna: están porque muestran el precio.
      </template>
      <DataTableTools
        :headers="CLINIC_HEADERS"
        :items="clinicRows.regular"
        noun="precios"
        noun-gender="m"
        label="los precios de las clínicas"
      >
        <template #item.amount="{ item }">
          <span v-if="item.kind === 'desde'">
            Desde <span>{{ dentalMoney(item.amount, item.currency) }}</span>
          </span>
          <span v-else>{{ dentalMoney(item.amount, item.currency) }}</span>
          <span v-if="item.kind !== 'precio' && item.kind !== 'desde'" class="dental-small">
            {{ DENTAL_KIND_LABELS[item.kind] }}
          </span>
          <span v-else-if="item.unit" class="dental-small">{{ item.unit }}</span>
        </template>
        <template #item.name="{ item }">
          <a :href="item.url" target="_blank" rel="noopener" class="notranslate" translate="no">{{
            item.name
          }}</a>
          <NuxtLink v-if="item.ficha" :to="localePath(item.ficha)" class="dental-small">
            Opiniones y horario
          </NuxtLink>
        </template>
        <template #item.address="{ item }">
          <span class="notranslate" translate="no">{{ item.address }}</span>
        </template>
        <template #item.city="{ item }">
          <span class="notranslate" translate="no">{{ item.city }}</span>
        </template>
        <template #item.seenAt="{ item }">
          <span>{{ formatIsoDay(item.seenAt, locale) }}</span>
        </template>
      </DataTableTools>
      <template v-if="clinicRows.promos.length">
        <h3 class="cu-block-title">Promociones</h3>
        <p>No entran en la tabla de arriba, porque se terminan o tienen condiciones.</p>
        <FactTable :headers="PROMO_HEADERS" :items="clinicRows.promos" caption="Promociones">
          <template #item.amount="{ item }">
            <strong>{{ dentalMoney(item.amount, item.currency) }}</strong>
          </template>
          <template #item.name="{ item }">
            <a :href="item.url" target="_blank" rel="noopener" class="notranslate" translate="no">{{
              item.name
            }}</a>
            <span class="dental-small notranslate" translate="no">{{ item.address }}</span>
          </template>
          <template #item.until="{ item }">
            <span v-if="item.until">{{ formatIsoDay(item.until, locale) }}</span>
            <span v-else class="text-medium-emphasis">Preguntá en la clínica</span>
          </template>
          <template #item.seenAt="{ item }">
            <span>{{ formatIsoDay(item.seenAt, locale) }}</span>
          </template>
        </FactTable>
      </template>
      <NuxtLink :to="localePath(DENTAL_DIRECTORY_PATH)" class="cu-link">
        Ver dentistas cerca tuyo
      </NuxtLink>
    </PageSection>

    <PageSection
      id="mutualistas"
      title="Cuánto sale la consulta en tu mutualista"
      intro="Es lo máximo que cada una puede cobrar por el ticket de una consulta odontológica. Los tratamientos van aparte."
    >
      <DataTableTools
        :headers="TICKET_HEADERS"
        :items="TICKET_ROWS"
        noun="mutualistas"
        label="las mutualistas"
        :initial-sort="[{ key: 'total', order: 'asc' }]"
      >
        <template #item.name="{ item }">
          <NuxtLink :to="localePath(`/mutualista/${item.id}`)" class="notranslate" translate="no">{{
            item.name
          }}</NuxtLink>
        </template>
        <template #item.total="{ item }">
          <span>{{ dentalMoney(item.total) }}</span>
        </template>
      </DataTableTools>
      <template #note>
        Son los máximos que el Ministerio de Salud Pública autorizó desde el 1 de julio de 2026. La
        planilla los da sin impuestos y les sumamos 10&nbsp;% de IVA. Donde dice que algunos pagan
        menos, la planilla tiene importes más bajos para afiliados por FONASA y no aclara para
        quiénes: preguntá el tuyo. Los demás tickets están en
        <NuxtLink :to="localePath('/tickets-mutualistas-uruguay')">cada mutualista</NuxtLink>.
      </template>
    </PageSection>

    <PageSection id="pagar-menos" title="Cómo pagar menos">
      <EngravedHead art="ficha-precio">
        <p class="mb-0">Tres opciones que existen hoy, con su condición.</p>
      </EngravedHead>
      <div class="dental-options">
        <SurfaceCard stretch>
          <h3 class="cu-block-title mb-2">Facultad de Odontología</h3>
          <BulletList>
            <li>La primera consulta es gratis. Después pagás según la lista de precios.</li>
            <li>
              En 2026 una limpieza sale {{ school('limpieza') }} y un arreglo
              {{ school('arreglo') }}.
            </li>
            <li>Queda en Las Heras 1925, Montevideo.</li>
            <li>
              Te atienden estudiantes u odontólogos. Los lugares dependen del calendario de cursos.
            </li>
          </BulletList>
          <template #footer>
            <a :href="FACULTY_PATIENTS_URL" target="_blank" rel="noopener">Cómo atenderse</a>
          </template>
        </SurfaceCard>
        <SurfaceCard stretch>
          <h3 class="cu-block-title mb-2">Préstamo del BPS para prótesis</h3>
          <BulletList>
            <li>Presta hasta 40 BPC, que en 2026 son <strong>$ 274.560</strong>.</li>
            <li>
              Es para quien tiene ingresos de hasta 15 BPC por mes: <strong>$ 102.960</strong> en
              2026.
            </li>
            <li>Se devuelve en 6, 12, 18 o 24 cuotas.</li>
            <li>
              El BPS actualizó la página el 3 de agosto de 2026. El valor de la BPC cambia en enero.
            </li>
          </BulletList>
          <template #footer>
            <a :href="BPS_LOAN_URL" target="_blank" rel="noopener">Requisitos en el BPS</a>
          </template>
        </SurfaceCard>
        <SurfaceCard stretch>
          <h3 class="cu-block-title mb-2">Tu mutualista, si entrás por FONASA</h3>
          <BulletList>
            <li>
              La <span class="notranslate" translate="no">SMI</span> no cobra a sus afiliados
              activos la consulta, la urgencia, la limpieza, la extracción sin cirugía ni el arreglo
              de caries simple con resina.
            </li>
            <li>También alcanza a cónyuges y menores. Si sos jubilado, preguntá antes.</li>
            <li>En otra mutualista, preguntá qué cubre antes de pagar afuera.</li>
          </BulletList>
          <template #footer>
            <a :href="SMI_DENTAL_URL" target="_blank" rel="noopener">Qué cubre la SMI</a>
          </template>
        </SurfaceCard>
      </div>
    </PageSection>

    <PageSection id="como-lo-hicimos" title="Cómo armamos esta página">
      <BulletList>
        <li>
          <strong>Referencia de la AOU.</strong> Es el nombre que le damos acá al documento
          «Asesoramiento Colectivizado para el Odontólogo General», de agosto de 2026. Incluye IVA.
          Si la AOU nombra un trabajo y no le pone precio, dice «Sin precio».
        </li>
        <li>
          <strong>Facultad de Odontología.</strong> Son los precios para pacientes que rigen en
          2026.
        </li>
        <li>
          <strong>Clínicas.</strong> Sólo entran las que publican el precio en su propia página, con
          nombre y dirección. Volvemos a mirar esas páginas y sacamos el precio que ya no está, la
          promoción que terminó y lo que nadie vio en 100 días.
        </li>
        <li>
          <strong>Lectores.</strong> Mostramos la mediana y lo que pagó la mitad del medio. Nunca
          una respuesta suelta.
        </li>
      </BulletList>
      <p>
        Esta página habla de precios. Qué tratamiento necesitás lo define un odontólogo después de
        revisarte.
      </p>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { uruguayToday } from '~/utils/bankosTerms'
import {
  BPS_LOAN_URL,
  DENTAL_DIRECTORY_PATH,
  DENTAL_KIND_LABELS,
  DENTAL_PRICES_PAGE,
  DENTAL_TICKET_FONASA_LABELS,
  DENTAL_TICKETS,
  DENTAL_TREATMENTS,
  dentalClinicRange,
  dentalClinicRows,
  dentalFaqs,
  dentalMoney,
  dentalNothingLive,
  dentalTicketTotal,
  dentalTreatment,
  FACULTY_PATIENTS_URL,
  FACULTY_VALID_TO,
  SMI_DENTAL_URL,
  type DentalClinicRow,
  type DentalQuoteRow,
  type DentalRange,
  type DentalTreatment,
} from '~/utils/dentalPrices'
import { formatIsoDay } from '~/utils/format'
import type { DataTableToolsHeader } from '~/utils/tableTools'

const { locale } = useI18n()
const localePath = useLocalePath()
/** Viaja del servidor al navegador: el día no puede cambiar entre los dos. */
const today = useState('dental-prices-today', () => uruguayToday())
const facultyExpired = computed(() => today.value > FACULTY_VALID_TO)
/** Si no contesta quedan los precios cargados a mano. */
const { data: published } = await useFetch('/api/dentista/precios/clinicas', {
  default: dentalNothingLive,
})
const clinicRows = computed(() => dentalClinicRows(today.value, published.value))
const faqs = computed(() => dentalFaqs(clinicRows.value.regular))
const rangeOf = (treatment: DentalTreatment) =>
  dentalClinicRange(treatment, clinicRows.value.regular)
/** Lo que el lector pasa de su presupuesto al formulario. */
const seed = ref<DentalQuoteRow[] | null>(null)

const reference = (key: string) => dentalMoney(dentalTreatment(key)!.aou!.amount)
const school = (key: string) => dentalMoney(dentalTreatment(key)!.faculty!.amount)
const consulta = computed(() => rangeOf(dentalTreatment('consulta')!))

const STATS = [
  { label: 'Consulta', value: reference('consulta'), note: 'Referencia de la AOU' },
  { label: 'Limpieza', value: reference('limpieza'), note: 'Referencia de la AOU' },
  { label: 'Arreglo simple', value: reference('arreglo'), note: 'Referencia de la AOU' },
  { label: 'Extracción simple', value: reference('extraccion'), note: 'Referencia de la AOU' },
]

type TreatmentRow = DentalTreatment & { range: DentalRange | null }
const treatmentRows = computed<TreatmentRow[]>(() =>
  DENTAL_TREATMENTS.map(treatment => ({ ...treatment, range: rangeOf(treatment) }))
)
const TREATMENT_HEADERS: DataTableToolsHeader<TreatmentRow>[] = [
  { key: 'label', title: 'Tratamiento', minWidth: 180 },
  {
    key: 'aou',
    title: 'Referencia de la AOU',
    align: 'end',
    stack: 'fact',
    text: ({ aou }) => (aou ? dentalMoney(aou.amount) : null),
    sortValue: ({ aou }) => aou?.amount,
  },
  {
    key: 'faculty',
    title: 'Facultad',
    align: 'end',
    stack: 'fact',
    text: ({ faculty, currency }) => (faculty ? dentalMoney(faculty.amount, currency) : null),
    sortValue: ({ faculty }) => faculty?.amount,
  },
  {
    key: 'clinics',
    title: 'Clínicas',
    align: 'end',
    stack: 'fact',
    text: ({ range, currency }) => (range ? dentalMoney(range.min, currency) : null),
    sortValue: ({ range }) => range?.min,
  },
  { key: 'note', title: 'Tené en cuenta', stack: 'prose', sortable: false, minWidth: 260 },
]

const CLINIC_HEADERS: DataTableToolsHeader<DentalClinicRow>[] = [
  { key: 'treatment', title: 'Tratamiento', minWidth: 160 },
  {
    key: 'amount',
    title: 'Precio',
    align: 'end',
    text: ({ amount, currency }) => dentalMoney(amount, currency),
    sortValue: ({ amount }) => amount,
  },
  { key: 'name', title: 'Clínica' },
  { key: 'address', title: 'Dirección', stack: 'prose', sortable: false, minWidth: 180 },
  { key: 'city', title: 'Ciudad' },
  { key: 'note', title: 'Qué incluye', stack: 'prose', sortable: false, minWidth: 200 },
  {
    key: 'seenAt',
    title: 'Visto el',
    text: ({ seenAt }) => formatIsoDay(seenAt, locale.value),
    sortValue: ({ seenAt }) => Date.parse(seenAt),
  },
]
const PROMO_HEADERS = [
  { key: 'treatment', title: 'Tratamiento' },
  { key: 'amount', title: 'Precio', align: 'end' },
  { key: 'name', title: 'Clínica' },
  { key: 'note', title: 'Condiciones', prose: true },
  { key: 'until', title: 'Hasta cuándo' },
  { key: 'seenAt', title: 'Visto el' },
] as const

const TICKET_ROWS = DENTAL_TICKETS.map(ticket => ({
  ...ticket,
  total: dentalTicketTotal(ticket),
  fonasaLabel: DENTAL_TICKET_FONASA_LABELS[ticket.fonasa],
}))
type TicketRow = (typeof TICKET_ROWS)[number]
const TICKET_HEADERS: DataTableToolsHeader<TicketRow>[] = [
  { key: 'name', title: 'Mutualista' },
  {
    key: 'total',
    title: 'Máximo con IVA',
    align: 'end',
    text: ({ total }) => dentalMoney(total),
    sortValue: ({ total }) => total,
  },
  { key: 'fonasaLabel', title: 'Si entrás por FONASA' },
]
</script>

<style scoped>
.dental-small {
  display: block;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.dental-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: var(--cu-space-4);
}
</style>
