<template>
  <VContainer class="solidarity-page py-8 py-md-12">
    <header class="mb-10">
      <VChip color="primary" variant="flat" size="small" class="mb-4">EGRESADOS</VChip>
      <h1 class="text-h4 text-md-h3 font-weight-bold mb-4">
        Fondo de Solidaridad: cuánto se paga en 2026 y desde cuándo
      </h1>
      <p class="lead mb-6">
        El aporte está fijado en <strong>BPC</strong>, no en pesos, así que el monto cambia solo
        cada 1° de enero. Con la BPC de {{ year }} en <strong>$&nbsp;{{ money(bpc) }}</strong
        >, la carrera de 4 años o más aporta <strong>$&nbsp;{{ money(oneBpc) }}</strong> al año
        entre el quinto y el noveno año del egreso y
        <strong>$&nbsp;{{ money(twoBpc) }}</strong> desde el décimo. Y no lo paga todo el mundo: hay
        un piso de ingresos de <strong>$&nbsp;{{ money(threshold) }}</strong> por mes.
      </p>

      <VCard class="warn-card pa-5 pa-md-6" variant="flat">
        <div class="d-flex align-start">
          <VIcon icon="mdi-alert-outline" color="warning" class="mr-3 mt-1" />
          <div>
            <p class="warn-title mb-2">La escala que devuelven los buscadores está derogada</p>
            <p class="mb-0">
              Muchos resúmenes todavía citan el aporte en
              <em>salarios mínimos nacionales</em> —cinco tercios, uno y medio— con un piso de 4
              salarios mínimos. Ése es el texto <strong>original</strong> de la Ley 16.524 y el de
              la Ley 17.451. El <strong>art. 271 de la Ley 19.535</strong> (2017) le dio nueva
              redacción al art. 3 de la Ley 16.524, y desde entonces la escala está en BPC y el piso
              es de 8 BPC. Es la diferencia entre un número correcto y uno equivocado por un factor
              grande.
            </p>
          </div>
        </div>
      </VCard>
    </header>

    <!-- Quién aporta -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Quién aporta</h2>
      <p class="section-intro mb-5">
        Las tres condiciones del art. 3 son acumulativas: hay que cumplir las tres.
      </p>
      <VRow>
        <VCol v-for="item in whoPays" :key="item.title" cols="12" md="4">
          <VCard class="fact-card pa-5 h-100" variant="flat">
            <VIcon :icon="item.icon" color="primary" class="mb-3" />
            <p class="fact-title mb-2">{{ item.title }}</p>
            <p class="mb-0">{{ item.body }}</p>
          </VCard>
        </VCol>
      </VRow>
    </section>

    <!-- La escala -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">La escala, fila por fila</h2>
      <p class="section-intro mb-5">
        Las cuatro filas que distingue la norma. El aporte es <strong>anual</strong>, no mensual, y
        la columna en pesos es la escala multiplicada por la BPC de {{ year }}.
      </p>
      <VTable class="cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th class="text-left">Carrera</th>
            <th class="text-left">Años desde el egreso</th>
            <th class="text-right">Aporte</th>
            <th class="text-right">En pesos ({{ year }})</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in SOLIDARITY_BRACKETS" :key="row.id">
            <td data-label="">{{ row.career }}</td>
            <td data-label="Años desde el egreso">{{ row.window }}</td>
            <td data-label="Aporte" class="text-right">
              {{ bpcLabel(row.bpc) }}
            </td>
            <td data-label="En pesos" class="text-right font-weight-bold">
              $&nbsp;{{ money(solidarityBpcToUyu(row.bpc, bpc)) }}
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="table-note mt-4 mb-0">
        La BPC de {{ year }} es de $&nbsp;{{ money(bpc) }} desde el 1° de enero. Podés verla, y su
        historia, en
        <NuxtLink :to="localePath('/indicadores/bpc')">el indicador de la BPC</NuxtLink>.
      </p>
    </section>

    <!-- Calculadora -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">¿Y en tu caso?</h2>
      <p class="section-intro mb-5">
        Poné cuánto duraba tu carrera y cuántos años pasaron desde que egresaste. La cuenta es la
        escala de arriba; el piso de ingresos se pregunta aparte porque depende de tu sueldo y no de
        tu carrera.
      </p>
      <VCard class="calc-card pa-5 pa-md-6" variant="flat">
        <VRow class="mb-2">
          <VCol cols="12" sm="6">
            <VSelect
              v-model="careerYears"
              :items="careerOptions"
              item-title="label"
              item-value="value"
              label="Duración de la carrera"
              density="comfortable"
              variant="outlined"
              hide-details
            />
          </VCol>
          <VCol cols="12" sm="6">
            <VTextField
              v-model.number="yearsSince"
              type="number"
              min="0"
              max="60"
              label="Años desde el egreso"
              density="comfortable"
              variant="outlined"
              hide-details
            />
          </VCol>
        </VRow>

        <VAlert v-if="verdict.status === 'aporta'" type="info" variant="tonal" class="mt-4">
          <p class="verdict mb-1">
            Te corresponde aportar <strong>$&nbsp;{{ money(verdict.uyu) }}</strong> al año ({{
              bpcLabel(verdict.bpc)
            }}), si tus ingresos superan los $&nbsp;{{ money(threshold) }} por mes.
          </p>
          <p class="verdict-note mb-0">{{ verdict.bracket }}.</p>
        </VAlert>
        <VAlert
          v-else-if="verdict.status === 'todavia-no'"
          type="success"
          variant="tonal"
          class="mt-4"
        >
          <p class="verdict mb-0">
            Todavía no se aporta: la obligación nace al cumplirse el
            <strong>quinto año</strong> del egreso, aunque ya estés trabajando en la profesión.
          </p>
        </VAlert>
        <VAlert v-else type="success" variant="tonal" class="mt-4">
          <p class="verdict mb-1">
            Con esa antigüedad ya se habrían cumplido los
            <strong>25 años de aportación</strong> que fija el literal B, contados desde el quinto
            año del egreso.
          </p>
          <p class="verdict-note mb-0">
            La cuenta supone que empezaste a aportar cuando la ley lo exige. Si empezaste más tarde,
            tu tope corre desde ahí y esto no lo puede saber.
          </p>
        </VAlert>
      </VCard>
    </section>

    <!-- Hasta cuándo -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Hasta cuándo se aporta</h2>
      <p class="section-intro mb-5">
        Se deja de aportar cuando ocurre <strong>lo primero</strong> de estas cuatro cosas. Son los
        literales A a D del art. 3.
      </p>
      <ul class="plain-list">
        <li v-for="cause in SOLIDARITY_END_CAUSES" :key="cause">{{ cause }}</li>
      </ul>
    </section>

    <!-- El adicional -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">
        El adicional: quién lo paga y cuánto en {{ year }}
      </h2>
      <p class="section-intro mb-5">
        Es un segundo aporte, aparte de la escala de arriba, y lo cobra el mismo Fondo. Se paga en
        anticipos mensuales, junto con el aporte.
      </p>
      <VRow class="mb-6">
        <VCol v-for="item in additionalFacts" :key="item.title" cols="12" md="4">
          <VCard class="fact-card pa-5 h-100" variant="flat">
            <VIcon :icon="item.icon" color="primary" class="mb-3" />
            <p class="fact-title mb-2">{{ item.title }}</p>
            <p class="mb-0">{{ item.body }}</p>
          </VCard>
        </VCol>
      </VRow>
      <VCard class="warn-card pa-5 pa-md-6 mb-6" variant="flat">
        <div class="d-flex align-start">
          <VIcon icon="mdi-alert-outline" color="warning" class="mr-3 mt-1" />
          <div>
            <p class="warn-title mb-2">La duración que cuenta no es la de tu plan de hoy</p>
            <p class="mb-0">
              Para el adicional, el Fondo mide la carrera con el plan de estudios que regía el
              <strong>{{ SOLIDARITY_CAREER_LENGTH_DATES.additional }}</strong> (la Ley 17.451); para
              el aporte de la escala, con el del
              <strong>{{ SOLIDARITY_CAREER_LENGTH_DATES.fund }}</strong> (la Ley 19.355). Por eso
              hay egresados de carreras que hoy duran cuatro años y pagan el adicional: si en 2002
              su carrera duraba cinco, el cobro no es un error.
            </p>
          </div>
        </div>
      </VCard>
      <VCard class="note-card pa-5 pa-md-6 mb-8" variant="flat">
        <div class="d-flex align-start">
          <VIcon icon="mdi-scale-balance" color="info" class="mr-3 mt-1" />
          <div>
            <p class="note-title mb-2">¿Lo derogaron? Todavía no</p>
            <p class="mb-0">
              El art. 493 de la Ley 20.075 lo bajó un 25 % en 2024 y otro 25 % en 2025, y dejó el
              resto para la Ley de Presupuesto 2025-2029. Esa ley, la 20.446, no consideró nuevas
              reducciones, así que en {{ year }} se paga la mitad del monto original.
            </p>
          </div>
        </div>
      </VCard>

      <h3 class="text-h6 font-weight-bold mb-3">Si te lo cobran y creés que no corresponde</h3>
      <StepList>
        <StepListItem v-for="s in claimSteps" :key="s.n" :n="s.n" :title="s.title">
          <p class="mb-0 text-medium-emphasis">{{ s.detail }}</p>
        </StepListItem>
      </StepList>
    </section>

    <!-- Dónde entra en tu bolsillo -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-2">Dónde aparece en tu bolsillo</h2>
      <p class="section-intro mb-5">
        El aporte es una deducción admitida del IRPF, así que no se paga «encima» del impuesto: baja
        la base.
      </p>
      <ul class="plain-list">
        <li>
          <NuxtLink :to="localePath('/herramientas/calculadora-sueldo-liquido')"
            >La calculadora de sueldo líquido</NuxtLink
          >
          tiene un campo para otras deducciones anuales: ahí va este aporte.
        </li>
        <li>
          <NuxtLink :to="localePath('/declaracion-de-irpf-uruguay')"
            >La declaración de IRPF</NuxtLink
          >
          es donde se computa la deducción si te toca declarar.
        </li>
        <li>
          <NuxtLink :to="localePath('/indicadores/bpc')">El valor de la BPC</NuxtLink> es lo único
          que hace mover este monto de un año al otro.
        </li>
      </ul>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <!-- FAQ -->
    <section class="mb-12">
      <h2 class="text-h5 font-weight-bold mb-4">Preguntas frecuentes</h2>
      <VExpansionPanels variant="accordion">
        <VExpansionPanel v-for="item in SOLIDARITY_FAQ" :key="item.question">
          <VExpansionPanelTitle>{{ item.question }}</VExpansionPanelTitle>
          <VExpansionPanelText>{{ item.answer }}</VExpansionPanelText>
        </VExpansionPanel>
      </VExpansionPanels>
    </section>

    <!-- Fuentes -->
    <section>
      <h2 class="text-h6 font-weight-bold mb-3">Fuentes</h2>
      <p class="section-intro mb-3">
        Verificadas el {{ verifiedAt }} contra el texto vigente, no contra un resumen.
      </p>
      <ul class="sources">
        <li v-for="source in SOLIDARITY_SOURCES" :key="source.url">
          <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.label }}</a>
        </li>
      </ul>
    </section>
  </VContainer>
</template>

<script setup lang="ts">
import {
  SOLIDARITY_ADDITIONAL_BPC,
  SOLIDARITY_ADDITIONAL_CAREER_YEARS,
  SOLIDARITY_ADDITIONAL_INCOME_THRESHOLD_BPC,
  SOLIDARITY_BPC_UYU,
  SOLIDARITY_BRACKETS,
  SOLIDARITY_CAREER_LENGTH_DATES,
  SOLIDARITY_END_CAUSES,
  SOLIDARITY_FAQ,
  SOLIDARITY_INCOME_THRESHOLD_BPC,
  SOLIDARITY_LATE_EXEMPTION_FINE_BPC,
  SOLIDARITY_SOURCES,
  SOLIDARITY_VERIFIED_AT,
  solidarityBpcToUyu,
  solidarityContribution,
  solidarityIncomeThresholdUyu,
  solidaritySeoDescription,
} from '~/utils/solidarityFund'

const localePath = useLocalePath()
const canonicalUrl = 'https://cambio-uruguay.com/fondo-de-solidaridad-uruguay'

const money = (value: number) => value.toLocaleString('es-UY', { maximumFractionDigits: 0 })
const bpcLabel = (value: number) => `${value.toLocaleString('es-UY')} BPC`

const bpc = SOLIDARITY_BPC_UYU
const year = 2026
const oneBpc = solidarityBpcToUyu(1, bpc)
const twoBpc = solidarityBpcToUyu(2, bpc)
const threshold = solidarityIncomeThresholdUyu(bpc)
const verifiedAt = new Date(`${SOLIDARITY_VERIFIED_AT}T00:00:00Z`).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const whoPays = [
  {
    icon: 'mdi-school-outline',
    title: 'Egresados de UdelaR, UTU terciaria y UTEC',
    body: 'El art. 3 alcanza a los egresados de la Universidad de la República, del nivel terciario del Consejo de Educación Técnico-Profesional y de la Universidad Tecnológica.',
  },
  {
    icon: 'mdi-calendar-clock',
    title: 'Desde el quinto año del egreso',
    body: 'Antes del quinto año no se aporta, aunque ya se esté ejerciendo. El año del egreso es el que cuenta, no el de la matrícula.',
  },
  {
    icon: 'mdi-cash-multiple',
    title: `Con ingresos de más de ${String(SOLIDARITY_INCOME_THRESHOLD_BPC)} BPC por mes`,
    body: `Hoy son $ ${money(threshold)} mensuales. Por debajo de ese piso no nace la obligación, pero la norma remite a la reglamentación para justificar ese nivel de ingresos: hay que declararlo, no basta con no pagar.`,
  },
]

const additionalUyu = solidarityBpcToUyu(SOLIDARITY_ADDITIONAL_BPC, bpc)
const additionalThreshold = solidarityBpcToUyu(SOLIDARITY_ADDITIONAL_INCOME_THRESHOLD_BPC, bpc)

// El adicional en tres datos; los montos salen de la BPC del año, como la escala.
const additionalFacts = [
  {
    icon: 'mdi-school-outline',
    title: `Sólo UdelaR, carreras de ${SOLIDARITY_ADDITIONAL_CAREER_YEARS} años o más`,
    body: 'Lo crea el art. 542 de la Ley 17.296 para los egresados de la Universidad de la República. Quien egresó de UTU o de UTEC no lo paga.',
  },
  {
    icon: 'mdi-cash-multiple',
    title: `Con ingresos de más de ${SOLIDARITY_ADDITIONAL_INCOME_THRESHOLD_BPC} BPC por mes`,
    body: `Hoy son $ ${money(additionalThreshold)} mensuales, un piso más bajo que el del aporte. Se empieza a pagar en enero del año en que se cumplen cinco años del egreso.`,
  },
  {
    icon: 'mdi-calendar-month-outline',
    title: `$ ${money(additionalUyu)} al año en ${year}`,
    body: 'Son 5/6 de BPC, el mismo monto desde el quinto año del egreso hasta el cese: a diferencia del aporte, no sube a los diez años.',
  },
]

// Qué hacer ante un cobro que no cuadra, en el orden en que conviene hacerlo.
const claimSteps = [
  {
    n: 1,
    title: 'Mirá qué tiene registrado el Fondo',
    detail:
      'En el Portal de Autogestión del Egresado figuran tu carrera y tu fecha de egreso. La fecha que cuenta es la del último examen o requisito aprobado, no la de expedición del título.',
  },
  {
    n: 2,
    title: 'Pedí por escrito la duración que tomaron',
    detail: `Por el formulario de contacto del Fondo, preguntá qué duración le asignaron a tu carrera al ${SOLIDARITY_CAREER_LENGTH_DATES.additional}. Si el plan de esa fecha duraba menos de ${SOLIDARITY_ADDITIONAL_CAREER_YEARS} años, el adicional no corresponde; si duraba ${SOLIDARITY_ADDITIONAL_CAREER_YEARS} o más, sí, aunque hoy dure menos.`,
  },
  {
    n: 3,
    title: 'Si ganás menos del piso, pedí la exención',
    detail: `Si tus ingresos laborales en Uruguay promediaron menos de $ ${money(additionalThreshold)} por mes, el adicional se exonera, y por debajo de $ ${money(threshold)} también el aporte. Se pide en el Portal con declaración jurada y comprobantes en los primeros 90 días del año siguiente; fuera de plazo se puede igual, con una multa de ${String(SOLIDARITY_LATE_EXEMPTION_FINE_BPC).replace('.', ',')} BPC por aporte y por año.`,
  },
  {
    n: 4,
    title: 'Si ya sabés que este año vas a quedar debajo',
    detail:
      'Si estás al día con los años anteriores, podés pedir la omisión de pago de los anticipos del año en curso: no los pagás y seguís pudiendo sacar el certificado de estar al día, que te pueden pedir para cobrar un sueldo o una factura.',
  },
]

const careerOptions = [
  { value: 3, label: 'Menos de 4 años' },
  { value: 4, label: '4 años o más' },
]
const careerYears = ref(4)
const yearsSince = ref(7)

const verdict = computed(() =>
  solidarityContribution(careerYears.value, Number(yearsSince.value), bpc)
)

const title = 'Fondo de Solidaridad 2026: cuánto se paga'
// La descripción se arma desde la escala y la BPC (`solidaritySeoDescription`) y no se escribe a
// mano: los tres montos que la hacen concreta cambian cada 1° de enero, y un literal quedaría
// desactualizado sin que nada falle. Su largo está medido contra los 155 caracteres del SERP.
const description = solidaritySeoDescription(bpc)

defineOgImageComponent('Cambio', {
  title: 'Fondo de Solidaridad',
  subtitle: 'Cuánto aporta cada egresado, y desde cuándo',
  tag: 'EGRESADOS',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'article',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  meta: [
    {
      name: 'keywords',
      content:
        'fondo de solidaridad, fondo de solidaridad uruguay, cuanto se paga fondo de solidaridad, fondo de solidaridad 2026, aporte fondo de solidaridad bpc, quienes pagan fondo de solidaridad, fondo de solidaridad udelar, adicional fondo de solidaridad, exoneracion fondo de solidaridad, hasta cuando se paga el fondo de solidaridad, ley 16524 articulo 3, fondo de solidaridad utec utu',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Fondo de Solidaridad',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: SOLIDARITY_FAQ.map(item => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: { '@type': 'Answer', text: item.answer },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.lead {
  font-size: 1.1rem;
  line-height: 1.7;
  max-width: 72ch;
  margin-top: 0;
}

.section-intro {
  max-width: 72ch;
  color: rgb(var(--v-theme-on-surface));
  opacity: 0.7;
  margin-top: 0;
}

.note-card {
  border: 1px solid rgba(var(--v-theme-info), 0.35);
  background: rgba(var(--v-theme-info), 0.06);
}

.warn-card {
  border: 1px solid rgba(var(--v-theme-warning), 0.35);
  background: rgba(var(--v-theme-warning), 0.06);
}

.note-title,
.warn-title,
.fact-title {
  font-weight: 700;
  margin-top: 0;
}

.fact-card,
.calc-card {
  border: 1px solid rgba(var(--v-border-color), 0.16);
}

.table-note {
  max-width: 72ch;
  font-size: 0.9rem;
  color: var(--cu-ink-soft);
}

.verdict {
  margin-top: 0;
}

.verdict-note {
  margin-top: 0.4rem;
  font-size: 0.9rem;
}

.plain-list,
.sources {
  margin-top: 0;
  padding-left: 1.25rem;
}

.plain-list li,
.sources li {
  margin-top: 0.4rem;
}
</style>
