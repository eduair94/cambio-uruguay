<!--
THESIS: La factura de OSE no se entiende mirando cuánta agua usaste, porque el saneamiento la cobra
otra vez. La página existe para decir eso con el decreto en la mano.
OWN-WORLD: Mismas superficies y tarjetas que /factura-de-ute-uruguay y /que-pasa-si-no-pago-antel,
que son sus dos hermanas: los tres servicios del hogar con la misma gramática.
STORY: Llegás con una factura cara, entendés de qué está hecha, y te vas sabiendo qué parte no
depende de vos.
-->
<template>
  <VContainer class="ose-page py-8 py-md-12">
    <header class="mb-6 mb-md-8">
      <ShareButtons corner />
      <VChip color="primary" variant="flat" size="small" class="mb-4">HOGAR</VChip>
      <h1 class="cu-page-title mb-4">
        Factura de OSE: por qué el saneamiento te cobra el agua dos veces
      </h1>
      <p class="cu-lead cu-ink-soft mb-6">
        Antes del primer metro cúbico, un hogar con saneamiento ya paga
        <strong>{{ formatUYU(floorWithSaneamiento) }} por mes</strong> en cargos fijos:
        {{ formatUYU(fixed.agua.monto) }} de agua más {{ formatUYU(fixed.saneamiento.monto) }} de
        saneamiento. Y después, cada metro cúbico se factura <strong>dos veces</strong>, porque el
        cargo variable del saneamiento es el {{ rule.porcentaje }} % del cargo variable de agua. Los
        importes son los que rigen desde el {{ decree.vigenciaDesde }}.
      </p>

      <VCard class="cu-panel pa-5 pa-md-6" variant="flat">
        <div class="text-overline mb-3">Lo que pagás sin abrir una canilla</div>
        <div class="floor-grid">
          <div class="floor-item">
            <div class="floor-h">{{ fixed.agua.label }}</div>
            <div class="floor-n">{{ formatUYU(fixed.agua.monto) }}</div>
            <p class="mb-0">{{ fixed.agua.detalle }}</p>
          </div>
          <div class="floor-item">
            <div class="floor-h">{{ fixed.saneamiento.label }}</div>
            <div class="floor-n">{{ formatUYU(fixed.saneamiento.monto) }}</div>
            <p class="mb-0">{{ fixed.saneamiento.detalle }}</p>
          </div>
          <div class="floor-item is-total">
            <div class="floor-h">Piso mensual</div>
            <div class="floor-n">{{ formatUYU(floorWithSaneamiento) }}</div>
            <p class="mb-0">
              Sin saneamiento el piso baja a {{ formatUYU(floorWithoutSaneamiento) }}: el cargo fijo
              de agua se paga igual.
            </p>
          </div>
        </div>
      </VCard>
    </header>

    <!-- De qué está hecha -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">De qué está hecha la factura</h2>
      <p class="section-intro mb-5">
        Son cuatro conceptos, no dos: cada uno de los dos servicios tiene su cargo fijo y su cargo
        variable. Así los describe URSEA, el regulador del sector.
      </p>

      <VCard variant="flat" class="cu-panel pa-0">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th>Servicio</th>
              <th>Concepto</th>
              <th>Cómo se calcula</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in components" :key="`${c.servicio}-${c.concepto}`">
              <td data-label="">{{ c.servicio }}</td>
              <td data-label="Concepto">
                <strong>{{ c.concepto }}</strong>
              </td>
              <td data-label="Cómo se calcula">{{ c.comoSeCalcula }}</td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
    </section>

    <!-- La regla que duplica -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">La regla que duplica</h2>
      <p class="section-intro mb-5">
        Es la línea que explica casi toda la sorpresa de una factura alta. El saneamiento no mide
        cuánta agua sale de tu casa: copia lo que se midió al entrar.
      </p>

      <VCard variant="flat" class="cu-panel pa-5 pa-md-6 mb-4">
        <blockquote class="decree-quote mb-3">«{{ rule.citaDecreto }}»</blockquote>
        <p class="quote-attr mb-0">
          {{ decree.numero }}, vigente desde el {{ decree.vigenciaDesde }}.
        </p>
      </VCard>

      <VCard variant="flat" class="warn-card cu-panel pa-5">
        <p class="card-title mb-2">Una precisión que las dos fuentes no dicen igual</p>
        <p class="mb-0">{{ rule.notaUrsea }}</p>
      </VCard>
    </section>

    <!-- Por qué sube -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Por qué sube más que el agua que usaste</h2>
      <p class="section-intro mb-5">
        Porque hay dos efectos que se multiplican, y ninguno de los dos es proporcional al consumo.
      </p>
      <div class="rule-list">
        <VCard variant="flat" class="cu-panel pa-5">
          <p class="card-title mb-2">1. El cargo variable es escalonado y creciente</p>
          <p class="mb-0">
            El precio del metro cúbico sube por tramos de consumo, así que los metros de más de un
            mes cargado no valen lo mismo que los primeros: caen en un tramo más caro.
          </p>
        </VCard>
        <VCard variant="flat" class="cu-panel pa-5">
          <p class="card-title mb-2">2. Ese cargo variable, ya encarecido, se cobra dos veces</p>
          <p class="mb-0">
            Si tenés saneamiento, el {{ rule.porcentaje }} % del cargo variable de agua se vuelve a
            facturar como cargo variable de saneamiento. El tramo más caro se paga por duplicado.
          </p>
        </VCard>
      </div>
    </section>

    <!-- Aumento 2027 -->
    <section id="aumento" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Cuánto aumenta en 2027</h2>
      <p class="section-intro mb-5">
        El ajuste global es de <strong>{{ formatPct(adjustment.total) }}&nbsp;%</strong>, pero cada
        cargo sube distinto: si gastás más de 15 m³ por mes, el agua te sube mucho más.
      </p>
      <VCard variant="flat" class="cu-panel pa-0">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th>Cargo</th>
              <th class="text-right">2026</th>
              <th class="text-right">2027</th>
              <th class="text-right">Sube</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in increases" :key="item.concepto">
              <td data-label="">{{ item.concepto }}</td>
              <td data-label="2026" class="text-right">{{ formatUYU(item.antes) }}</td>
              <td data-label="2027" class="text-right">
                {{ formatUYU(item.ahora) }}
                <span class="text-caption text-medium-emphasis">{{ item.unidad }}</span>
              </td>
              <td data-label="Sube" class="text-right">
                <strong>{{ formatPct(oseIncreasePct(item)) }}&nbsp;%</strong>
              </td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
      <p class="text-body-2 text-medium-emphasis mt-3 mb-0">
        Todos los tramos de hasta 15 m³ suben {{ formatPct(lowPct) }}&nbsp;%, y todos los de más de
        15 m³, alrededor de {{ formatPct(highPct) }}&nbsp;%. Del ajuste global,
        {{ formatPct(adjustment.precios) }} puntos son por la variación de precios y
        {{ formatPct(adjustment.crecimientoReal) }}, crecimiento real.
      </p>
    </section>

    <!-- Verano -->
    <section id="verano" class="cu-gap-below">
      <h2 class="cu-section-title mb-2">Desde {{ summer.desde }}, el agua sale más en verano</h2>
      <p class="section-intro mb-5">
        De diciembre a marzo, las casas que gasten más de 15 m³ en el mes van a pagar un sobreprecio
        sobre el cargo variable de agua. Este verano todavía no se cobra.
      </p>
      <VCard variant="flat" class="cu-panel pa-0">
        <VTable class="cu-mobile-cards" density="comfortable">
          <thead>
            <tr>
              <th>Consumo del mes</th>
              <th>Cargo variable de agua</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="step in summer.tramos" :key="step.consumo">
              <td data-label="Consumo">{{ step.consumo }}</td>
              <td data-label="Cargo variable">{{ step.recargo }}</td>
            </tr>
          </tbody>
        </VTable>
      </VCard>
    </section>

    <!-- Papel -->
    <VAlert type="info" variant="tonal" density="comfortable" class="cu-gap-below">
      La factura en papel pasa de {{ formatUYU(paper.antes) }} a
      <strong>{{ formatUYU(paper.ahora) }}</strong> por envío. Por correo electrónico no tiene
      costo:
      <a
        href="https://www.ose.com.uy/tramite/solicitud-de-envio-de-factura-por-correo-electronico"
        target="_blank"
        rel="noopener noreferrer"
        >pedila en la web de OSE</a
      >.
    </VAlert>

    <!-- Lo que no publicamos -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Lo que esta página no publica, y por qué</h2>
      <VCard variant="flat" class="warn-card cu-panel pa-5">
        <p class="card-title mb-2">La tabla de tramos del cargo variable de agua</p>
        <ProseText class="mb-3">
          <p>
            El decreto la trae, pero con dos lecturas incompatibles y sin una segunda fuente que las
            dirima, preferimos no publicar una tabla de la que sale tu cuenta del agua.
          </p>
          <p>
            Sus filas mezclan dos unidades: las de los primeros tramos dicen «por mes» y las
            siguientes «el m3».
          </p>
          <p>
            Leídas de corrido, las filas dan una escala que no sube de forma pareja, y URSEA
            describe el cargo variable como un precio por metro cúbico creciente por tramos, que es
            lo contrario.
          </p>
        </ProseText>
        <p class="mb-0">
          El texto que rige es el del decreto:
          <a :href="decree.url" target="_blank" rel="noopener noreferrer">{{ decree.numero }}</a
          >. Las bonificaciones (tarifa social, jubilados) tienen su propio régimen y tampoco se
          detallan acá.
        </p>
      </VCard>
    </section>

    <!-- La unidad intermedia, antes de las preguntas: mismo corte que FaqSection (ver
         docs/seo/adsense-growth-loop.md, 31/10/2026). Sólo dibuja en densidad normal. -->
    <AdSlot placement="in-article" class="mb-6" />
    <!-- FAQ -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Preguntas frecuentes</h2>
      <FaqPanels :items="faq" />
    </section>

    <!-- Las otras dos del hogar -->
    <section class="cu-gap-below">
      <h2 class="cu-section-title mb-4">Las otras dos facturas del hogar</h2>
      <div class="rule-list">
        <VCard variant="flat" class="cu-panel pa-5">
          <p class="card-title mb-2">Factura de UTE: por qué sube</p>
          <p class="mb-3">Los escalones del kWh, la potencia contratada y las bonificaciones.</p>
          <VBtn
            :to="localePath('/factura-de-ute-uruguay')"
            color="primary"
            variant="text"
            append-icon="mdi-arrow-right"
            class="cu-btn-flush"
          >
            Ver la página
          </VBtn>
        </VCard>
        <VCard variant="flat" class="cu-panel pa-5">
          <p class="card-title mb-2">Deuda con Antel: corte y reconexión</p>
          <p class="mb-3">Qué pasa si no pagás, cuándo cortan y cuánto demora volver.</p>
          <VBtn
            :to="localePath('/que-pasa-si-no-pago-antel')"
            color="primary"
            variant="text"
            append-icon="mdi-arrow-right"
            class="cu-btn-flush"
          >
            Ver la página
          </VBtn>
        </VCard>
      </div>
    </section>

    <!-- Fuentes -->
    <PageSources :sources="sources">
      Cifras contrastadas el {{ verifiedAt }}. Las tarifas se aprueban por decreto todos los años:
      esta página es informativa y el decreto vigente es el que vale.
    </PageSources>
  </VContainer>
</template>

<script setup lang="ts">
import { formatUYU } from '~/utils/format'
import {
  OSE_ADJUSTMENT,
  OSE_BILL_COMPONENTS,
  OSE_DECREE,
  OSE_FAQ,
  OSE_FIXED_CHARGES,
  OSE_INCREASES,
  OSE_PAPER_BILL,
  OSE_SOURCES,
  OSE_SUMMER_SURCHARGE,
  OSE_VERIFIED_AT,
  SANEAMIENTO_RULE,
  fixedMonthlyFloor,
  oseIncreasePct,
} from '~/utils/oseBill'

const localePath = useLocalePath()

const fixed = OSE_FIXED_CHARGES
const rule = SANEAMIENTO_RULE
const decree = OSE_DECREE
const adjustment = OSE_ADJUSTMENT
const increases = OSE_INCREASES
const lowPct = oseIncreasePct(OSE_INCREASES[2]!)
const highPct = oseIncreasePct(OSE_INCREASES[3]!)
const summer = OSE_SUMMER_SURCHARGE
const paper = OSE_PAPER_BILL
const formatPct = (value: number) => value.toLocaleString('es-UY')
const components = OSE_BILL_COMPONENTS
const faq = OSE_FAQ
const sources = OSE_SOURCES

const floorWithSaneamiento = fixedMonthlyFloor(true)
const floorWithoutSaneamiento = fixedMonthlyFloor(false)

const verifiedAt = new Date(OSE_VERIFIED_AT).toLocaleDateString('es-UY', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const canonicalUrl = 'https://cambio-uruguay.com/factura-de-ose-uruguay'
const title = 'Factura de OSE: pagás el agua dos veces'
const description =
  'Con saneamiento pagás $ 508,68 de cargos fijos por mes antes del primer m³, y cada m³ se cobra dos veces. En 2027 OSE sube 8,5 % global, y no todo igual.'

defineOgImageComponent('Cambio', {
  title: 'Factura de OSE: el agua se paga dos veces',
  subtitle: 'Cargos fijos, saneamiento y aumento de 2027',
  tag: 'HOGAR',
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
        'factura de ose, tarifa ose 2027, tarifas ose 2027, cargo fijo ose, saneamiento ose cuanto es, por que viene tan cara la factura de ose, ose cargo variable, sobreprecio de verano ose, aumento ose 2027, ose montevideo tarifa, cuanto cuesta el agua en uruguay',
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
              { '@type': 'ListItem', position: 2, name: 'Factura de OSE', item: canonicalUrl },
            ],
          },
          {
            '@type': 'FAQPage',
            mainEntity: OSE_FAQ.map(f => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: f.answer },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
/* Vuetify 4 no resetea el `margin-block` de los bloques de texto y acá el gap lo declara el autor:
   sin esto, cada `<p>` que sigue a un hermano se abre 1em por su cuenta. */
.section-intro {
  margin-top: 0;
  opacity: 0.78;
}
.card-title {
  margin-top: 0;
  font-weight: 600;
}

.warn-card {
  border-color: rgba(var(--v-theme-warning), 0.45);
}

.floor-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
  gap: 1.25rem;
}
/* Marcador de lista, no tab de tarjeta: estos ítems no tienen fondo propio. */
.floor-item {
  padding-left: 0.9rem;
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.floor-h {
  font-size: var(--cu-font-meta);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.65;
}
.floor-n {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.3;
}
.floor-item p {
  margin-top: 0.35rem;
  font-size: var(--cu-font-list);
  opacity: 0.8;
}

.rule-list {
  display: grid;
  gap: 0.85rem;
}

.decree-quote {
  padding-left: 1rem;
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  font-style: italic;
  line-height: 1.6;
}
.quote-attr {
  margin-top: 0;
  font-size: var(--cu-font-list);
  opacity: 0.7;
}
</style>
