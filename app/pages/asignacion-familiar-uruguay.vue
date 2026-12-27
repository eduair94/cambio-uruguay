<template>
  <VContainer class="afam-page py-8 py-md-12">
    <header class="mb-6 mb-md-8">
      <ShareButtons corner />
      <VChip color="primary" variant="flat" size="small" class="mb-4">BPS Y PRESTACIONES</VChip>
      <h1 class="cu-page-title mb-4">Asignación familiar en Uruguay: cuánto es y quién la cobra</h1>
      <p class="cu-lead mt-0 mb-6">
        Hay <strong>dos prestaciones distintas con el mismo nombre</strong>. La contributiva
        (Decreto Ley 15.084) paga <strong>$ 1.347</strong> o <strong>$ 674</strong> por mes por hijo
        según los ingresos del hogar, y se deposita cada dos meses. La del
        <strong>Plan de Equidad</strong> (Ley 18.227) paga <strong>$ 2.686,51</strong> por mes por
        el primer hijo, todos los meses. Son incompatibles: se cobra una o la otra. Importes de BPS
        con vigencia {{ ASIGNACION_FAMILIAR_VIGENCIA }}.
      </p>

      <KeyNote icon="mdi-swap-horizontal-bold" label="Lo que casi nadie menciona">
        El art. 9 de la Ley 18.227 no solo declara incompatibles las dos asignaciones: agrega que
        <strong>«se podrá optar en todo momento»</strong> por la del Plan de Equidad, y que esa
        tiene <strong>preferencia en caso de controversia</strong>. Como por el primer hijo el Plan
        de Equidad paga casi el doble que la franja más alta de la contributiva, para un hogar que
        califique en los dos la opción no es neutra. Quién califica lo resuelve BPS, pero la puerta
        a pedirlo está abierta todo el tiempo.
      </KeyNote>

      <KeyNote class="mt-4" icon="mdi-calendar-star" label="Qué cambia en 2027">
        Por los embarazos y los hijos nacidos desde 2025 empieza la
        <NuxtLink :to="localePath('/uruguay-abraza-asignacion-unificada')"
          >asignación unificada Uruguay Abraza</NuxtLink
        >, que paga de $ 3.300 a $ 10.000 por mes. Los nacidos hasta 2024 siguen con las dos de esta
        página, y desde febrero de 2027 la contributiva también se cobra todos los meses. En marzo,
        si va a una escuela pública incluida, se suma el
        <NuxtLink :to="localePath('/bono-escolar-uruguay')">bono escolar</NuxtLink>.
      </KeyNote>
    </header>

    <!-- Cuándo se paga: sale del mismo calendario que /fecha-de-cobro-bps-uruguay -->
    <section v-if="calendars.length" class="cu-gap-below" data-testid="asignacion-fechas">
      <h2 class="cu-section-title mb-2">Cuándo se paga la asignación familiar</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Va con el calendario de activos del BPS. En banco o en la tarjeta de asignaciones se
        acredita el primer día; en efectivo, dentro del período. La del Plan de Equidad se cobra
        todos los meses; la contributiva, cada dos hasta enero de 2027 y todos los meses desde
        febrero.
      </p>

      <VTable class="cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th scope="col">Mes de cobro</th>
            <th scope="col">Banco o tarjeta</th>
            <th scope="col">Red de cobranza</th>
            <th scope="col">Oficinas centrales del BPS</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="month in calendars" :key="month.month">
            <td data-label="" class="font-weight-medium">
              {{ month.label }}
            </td>
            <td v-for="row in month.rows" :key="row.id" :data-label="FECHAS_LABELS[row.id]">
              {{ bpsPaymentRange(row) }}
            </td>
          </tr>
        </tbody>
      </VTable>
      <p class="text-body-2 text-medium-emphasis mt-4 mb-0">
        El resto del año y cómo saber tu fecha con la cédula están en
        <NuxtLink :to="localePath('/fecha-de-cobro-bps-uruguay')">fecha de cobro del BPS</NuxtLink>.
      </p>
    </section>

    <!-- Comparación -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Las dos asignaciones, lado a lado</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        La contributiva se genera por trabajar (o por haber trabajado); la del Plan de Equidad, por
        la situación del hogar. Cambian el monto, la frecuencia del pago y hasta quién decide si te
        corresponde.
      </p>

      <VTable class="comp-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th />
            <th>Contributiva (Decreto Ley 15.084)</th>
            <th>Plan de Equidad (Ley 18.227)</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in COMPARACION" :key="f.key">
            <td data-label="" class="font-weight-medium text-no-wrap">{{ f.label }}</td>
            <td data-label="Contributiva" class="text-body-2">{{ f.contributiva }}</td>
            <td data-label="Plan de Equidad" class="text-body-2">{{ f.equidad }}</td>
          </tr>
        </tbody>
      </VTable>
    </section>

    <!-- Contributiva -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Cuánto paga la contributiva, y hasta qué ingreso</h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Dos franjas, y por encima de la segunda no corresponde nada. Los topes son de los
        <strong>ingresos nominales sumados del hogar</strong>, y valen para hogares de hasta dos
        beneficiarios.
      </p>

      <VTable class="franja-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th>Si los ingresos del hogar no superan</th>
            <th>Se cobra por mes, por hijo</th>
            <th>Detalle</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in FRANJAS_CONTRIBUTIVAS" :key="f.topeIngresos">
            <td data-label="Tope de ingresos" class="text-no-wrap font-weight-medium">
              {{ pesos(f.topeIngresos) }}
            </td>
            <td data-label="Monto" class="text-no-wrap">
              <VChip color="primary" size="small" variant="tonal">{{
                pesos(f.montoMensual)
              }}</VChip>
            </td>
            <td data-label="Detalle" class="text-caption text-medium-emphasis">{{ f.detail }}</td>
          </tr>
        </tbody>
      </VTable>

      <VCard variant="flat" class="note-card cu-surface pa-5 mt-6">
        <ProseText class="note-text mb-0"
          ><p>
            <VIcon icon="mdi-calendar-sync-outline" color="warning" size="18" class="mr-1" />
            <strong>El depósito viene cada dos meses.</strong> BPS define esta prestación como
            «bimestral», pero publica el monto <em>por mes</em>. Por eso el importe que llega a la
            cuenta es el doble del de la tabla, y no es un pago de más.
          </p>
          <p>
            Con tres hijos o más, además, el tope sube <strong>1,2338 BPC</strong> ({{
              pesos(TOPE_INCREMENTO_POR_BENEFICIARIO)
            }}
            con vigencia {{ ASIGNACION_FAMILIAR_VIGENCIA }}) por cada hijo adicional. Queda en:
          </p>
          <BulletList
            ><li>
              <strong>Con tres hijos:</strong>
              {{ pesos(topeDeIngresos(FRANJAS_CONTRIBUTIVAS[1]!.topeIngresos, 3)) }}.
            </li>
            <li>
              <strong>Con cuatro:</strong>
              {{ pesos(topeDeIngresos(FRANJAS_CONTRIBUTIVAS[1]!.topeIngresos, 4)) }}.
            </li>
            <li>
              <strong>Con cinco:</strong>
              {{ pesos(topeDeIngresos(FRANJAS_CONTRIBUTIVAS[1]!.topeIngresos, 5)) }}.
            </li></BulletList
          >
          <p>En esos casos el monto que corresponde es el de la segunda franja.</p></ProseText
        >
      </VCard>
    </section>

    <!-- La fórmula -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">
        Por qué en el Plan de Equidad cada hijo cobra menos que el anterior
      </h2>
      <p class="section-intro text-medium-emphasis mb-5">
        Porque el art. 4 de la Ley 18.227 no fija un monto por hijo. Multiplica el monto base por la
        cantidad de beneficiarios <strong>elevada al exponente 0,6</strong> y recién después divide
        el resultado entre esa misma cantidad. El hogar cobra más con cada hijo; cada hijo, menos.
      </p>

      <VCard variant="flat" class="formula-card cu-surface pa-5 pa-md-6 mb-6">
        <div class="cu-formula mb-3">
          <span class="cu-term cu-term-law">{{ pesos(EQUIDAD_BASE) }}</span>
          <span class="cu-formula-op">×</span>
          <span class="cu-term">(cantidad de hijos)<sup>0,6</sup></span>
          <span class="cu-formula-op">=</span>
          <span class="cu-term cu-term-result">lo que cobra el hogar por mes</span>
        </div>
        <div class="cu-formula mb-3">
          <span class="cu-term cu-term-result">lo que cobra el hogar</span>
          <span class="cu-formula-op">÷</span>
          <span class="cu-term">cantidad de hijos</span>
          <span class="cu-formula-op">=</span>
          <span class="cu-term cu-term-law">lo que le toca a cada uno</span>
        </div>
        <p class="formula-note text-body-2 text-medium-emphasis mb-0">
          El monto base es el «$ 700 de enero de 2008» del literal A), ajustado por IPC hasta
          {{ ASIGNACION_FAMILIAR_VIGENCIA }}. Los beneficiarios con discapacidad quedan fuera de
          esta escala: cobran {{ pesos(EQUIDAD_DISCAPACIDAD) }} fijos, que no bajan porque haya más
          hijos. Quien cursa nivel intermedio suma un complemento de
          {{ pesos(EQUIDAD_COMPLEMENTO_MEDIA) }} por el primer beneficiario.
        </p>
      </VCard>

      <VTable class="escala-table cu-mobile-cards" density="comfortable">
        <thead>
          <tr>
            <th>Hijos en el hogar</th>
            <th>Cobra cada uno, por mes</th>
            <th>Entra al hogar, por mes</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in EQUIDAD_ESCALA" :key="e.beneficiarios">
            <td data-label="Hijos" class="font-weight-medium">
              {{ e.beneficiarios }} {{ e.beneficiarios === 1 ? 'hijo' : 'hijos' }}
            </td>
            <td data-label="Cada uno" class="text-no-wrap">{{ pesos(e.porBeneficiario) }}</td>
            <td data-label="Total del hogar" class="text-no-wrap">
              <VChip color="primary" size="small" variant="tonal">{{ pesos(e.totalHogar) }}</VChip>
            </td>
          </tr>
        </tbody>
      </VTable>

      <VCard variant="flat" class="note-card cu-surface pa-5 mt-6">
        <p class="note-text mb-0">
          <VIcon icon="mdi-information-outline" color="warning" size="18" class="mr-1" />
          Esta tabla es la aritmética del art. 4 aplicada al valor base que publica BPS, no una
          tabla oficial de importes: el redondeo con el que BPS liquida cada hogar es suyo, y el
          monto final depende además del nivel educativo de cada beneficiario. Sirve para entender
          la forma de la escala y para detectar un pago que se salga mucho de ella.
        </p>
      </VCard>
    </section>

    <!-- Lo que no publicamos -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Lo que esta página no te va a decir</h2>
      <VCard variant="flat" class="warn-card cu-surface pa-5 pa-md-6">
        <ProseText class="callout-text mb-0"
          ><p>
            <strong>A partir de qué ingreso se considera «vulnerable» un hogar.</strong> El art. 2
            de la Ley 18.227 no fija un número: manda determinarlo «conforme a criterios
            estadísticos» y remite a la reglamentación. Para eso pesa:
          </p>
          <BulletList
            ><li>Ingresos.</li>
            <li>Condiciones de la vivienda y del entorno.</li>
            <li>Composición del hogar.</li>
            <li>Características de sus integrantes.</li>
            <li>Situación sanitaria.</li></BulletList
          >
          <p>
            El índice concreto con el que BPS puntúa cada hogar no es un dato publicado, así que
            cualquier umbral que pusiéramos acá sería inventado.
          </p>
          <p>La única forma de saberlo es solicitarlo y que BPS evalúe.</p></ProseText
        >
      </VCard>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <!-- FAQ -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Preguntas frecuentes</h2>
      <FaqPanels :items="ASIGNACION_FAMILIAR_FAQ" />
    </section>

    <!-- Related -->
    <section class="cu-gap-below">
      <h2 class="cu-block-title mb-3">Seguir por acá</h2>
      <RowList>
        <RowItem :to="localePath('/licencia-por-maternidad-y-paternidad-uruguay')">
          Licencia por maternidad y paternidad
        </RowItem>
        <RowItem :to="localePath('/salario-vacacional-uruguay')">
          Salario vacacional y licencia
        </RowItem>
        <RowItem :to="localePath('/embargo-de-sueldo-uruguay')"> Embargo de sueldo </RowItem>
        <RowItem :to="localePath('/denunciar-trabajo-en-negro-uruguay')">
          Denunciar trabajo en negro
        </RowItem>
        <RowItem :to="localePath('/indicadores')"> Valor de la BPC y la UI </RowItem>
      </RowList>
    </section>

    <!-- Sources -->
    <PageSources :sources="ASIGNACION_FAMILIAR_SOURCES">
      Contrastado contra las páginas oficiales del BPS y el texto de la Ley 18.227 en IMPO el
      {{ verifiedAt }}. Todos los importes en pesos son los de la vigencia
      {{ ASIGNACION_FAMILIAR_VIGENCIA }} y se ajustan por IPC en las mismas oportunidades en que se
      ajustan las remuneraciones de la Administración Central (Ley 18.227, art. 10): si estás
      leyendo esto después de un ajuste, el número de BPS manda sobre el de acá. Esta página es
      informativa; quien resuelve cada caso es el BPS.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import {
  ASIGNACION_FAMILIAR_FAQ,
  ASIGNACION_FAMILIAR_SOURCES,
  ASIGNACION_FAMILIAR_VERIFIED_AT,
  ASIGNACION_FAMILIAR_VIGENCIA,
  COMPARACION,
  EQUIDAD_BASE,
  EQUIDAD_COMPLEMENTO_MEDIA,
  EQUIDAD_DISCAPACIDAD,
  EQUIDAD_ESCALA,
  FRANJAS_CONTRIBUTIVAS,
  TOPE_INCREMENTO_POR_BENEFICIARIO,
  topeDeIngresos,
} from '~/utils/asignacionFamiliar'
import { bpsAsignacionCalendars, bpsPaymentRange } from '~/utils/bpsPaymentDates'

const localePath = useLocalePath()

// El instante viaja en el payload: servidor y navegador eligen el mismo mes al hidratar.
const now = useState('asignacion-now', () => Date.now())
const calendars = computed(() => bpsAsignacionCalendars(new Date(now.value)))
const FECHAS_LABELS: Readonly<Record<string, string>> = {
  banco: 'Banco o tarjeta',
  red: 'Red de cobranza',
  sede: 'Oficinas centrales del BPS',
}

/** Pesos uruguayos, sin centavos cuando el importe es redondo. */
function pesos(value: number): string {
  const decimals = Number.isInteger(value) ? 0 : 2
  return `$\u00A0${value.toLocaleString('es-UY', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`
}

const verifiedAt = new Date(`${ASIGNACION_FAMILIAR_VERIFIED_AT}T12:00:00Z`).toLocaleDateString(
  'es-UY',
  { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }
)

const canonicalUrl = 'https://cambio-uruguay.com/asignacion-familiar-uruguay'
// El título y la descripción llevan los montos y la edad tope porque son lo que se busca
// ("cuánto es la asignación por hijo", "hasta qué edad se cobra"). Son literales para que
// `seoTitleBudget` y `seoDescriptionBudget` los midan; que no se despeguen de FRANJAS_CONTRIBUTIVAS,
// EQUIDAD_BASE y la vigencia lo vigila `snippetConLaRespuesta.test.ts`.
const title = 'Asignación familiar: $ 1.347 o $ 2.686,51'
const description =
  'Contributiva: $ 1.347 o $ 674 al mes por hijo, según el ingreso del hogar. Plan de Equidad: $ 2.686,51 por el primero. Hasta los 18 si estudia. BPS 1/2026.'

defineOgImageComponent('Cambio', {
  title: 'Asignación familiar en Uruguay',
  subtitle: '$ 1.347, $ 674 o $ 2.686,51 por mes: cuál te toca',
  tag: 'BPS',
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
        'asignacion familiar uruguay, asignaciones familiares bps, cuanto es la asignacion familiar, plan de equidad bps, asignacion familiar plan de equidad, ley 18227, decreto ley 15084, tope de ingresos asignacion familiar, cada cuanto se cobra la asignacion familiar, asignacion familiar hasta que edad, como pedir la asignacion familiar',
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
                name: 'Asignación familiar en Uruguay',
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: ASIGNACION_FAMILIAR_FAQ.map(f => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
          {
            '@type': 'Article',
            headline: title,
            description,
            inLanguage: 'es-UY',
            mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
            publisher: {
              '@type': 'Organization',
              name: 'Cambio Uruguay',
              url: 'https://cambio-uruguay.com',
            },
            citation: ASIGNACION_FAMILIAR_SOURCES.map(s => ({
              '@type': 'CreativeWork',
              name: s.label,
              url: s.url,
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
/* Vuetify 4 no cero los márgenes de los bloques de texto, y un <p> que sigue a un hermano se come
   cualquier separación menor a 1em: por eso cada uno declara el suyo. Ver app/AGENTS.md. */
.section-intro,
.formula-note {
  max-width: 72ch;
  margin-top: 0;
}
.callout-text,
.note-text {
  margin-top: 0;
}

.warn-card {
  background: rgba(var(--v-theme-primary), 0.06);
}
.note-card {
  background: rgba(var(--v-theme-warning), 0.06);
}

.comp-table :deep(th),
.franja-table :deep(th),
.escala-table :deep(th) {
  white-space: nowrap;
}
.comp-table :deep(td) {
  line-height: 1.5;
  padding-top: 10px;
  padding-bottom: 10px;
}
</style>
