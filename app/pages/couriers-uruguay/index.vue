<template>
  <VContainer class="couriers-page pb-8">
    <!-- Breadcrumb -->
    <div class="mb-3">
      <VBtn :to="localePath('/herramientas')" variant="text" size="small" class="cu-btn-flush">
        <VIcon start size="small">mdi-arrow-left</VIcon>
        Herramientas
      </VBtn>
    </div>

    <!-- Header -->
    <VCard variant="elevated" class="overflow-hidden mb-4" elevation="8">
      <div class="bg-gradient-couriers pa-6 on-dark">
        <div class="d-flex align-center ga-4">
          <VAvatar size="56" class="d-none d-md-flex flex-shrink-0 bg-white">
            <VIcon size="32" color="primary">mdi-truck-fast-outline</VIcon>
          </VAvatar>
          <div class="flex-grow-1">
            <ShareButtons corner text="Couriers para comprar en el exterior desde Uruguay" />
            <h1 class="cu-page-title text-white mb-2">
              Couriers para comprar en el exterior desde Uruguay
            </h1>
            <p class="text-body-1 text-grey-lighten-2 mb-0 couriers-intro">
              Comparativa de los principales couriers puerta a puerta (Miami → Uruguay): tarifa de
              referencia por kilo, cargo de manejo y demora. Valores verificados el
              {{ ratesVerifiedLabel }}.
            </p>
          </div>
        </div>
      </div>
    </VCard>

    <!-- How it ties to the import calculator -->
    <VAlert
      type="info"
      variant="tonal"
      density="comfortable"
      class="mb-4"
      icon="mdi-information-outline"
    >
      <ProseText class="mb-1"
        ><p>El flete que te cobra el courier <strong>no integra la factura de compra</strong>.</p>
        <BulletList
          ><li>
            <strong>En el régimen postal:</strong> el impuesto se calcula sobre el total de la
            factura original, con todos los conceptos que figuren adicionados en ella, incluido el
            envío que te cobra el vendedor.
          </li>
          <li>
            <strong>Fuera del régimen postal:</strong> es al revés, ahí la base del IVA es el valor
            en aduana (el CIF, que sí incluye flete y seguro) más el arancel.
          </li>
          <li>
            <strong>Particular fuera del régimen postal:</strong> si es el que importa, esa suma se
            incrementa un 50% (Título 10 del T.O. 2023, art. 13 lit. B).
          </li></BulletList
        ></ProseText
      >
      <ProseText class="mb-0"
        ><p>
          Y ojo con los paquetes chicos: aun usando la franquicia, el IVA de un envío postal
          <strong>no puede ser inferior a US$ 20 por envío</strong>, salvo que el envío esté
          integrado exclusivamente por bienes exonerados.
        </p>
        <BulletList
          ><li>
            <strong>Qué norma lo fija:</strong> el Título 10 del T.O. 2023, art. 13 lit. B, inciso
            agregado por la Ley 20.446 art. 660.
          </li>
          <li>
            <strong>En la práctica:</strong> ese piso muerde en toda compra de menos de US$ 90,91 a
            la tasa del 22%.
          </li>
          <li>
            <strong>En las preguntas frecuentes de franquicia:</strong> ni el MEF ni la DNA lo
            mencionan, solo lo citan para el 60%.
          </li></BulletList
        >
        <p>
          <NuxtLink
            :to="localePath('/herramientas/calculadora-impuestos-importacion')"
            class="couriers-link cu-link"
          >
            Estimá los impuestos de tu compra
          </NuxtLink>
          antes de comprar.
        </p></ProseText
      >
    </VAlert>

    <!-- Comparison -->
    <VCard variant="elevated" class="couriers-card cu-panel pa-4 pa-sm-6">
      <h2 class="cu-block-title mb-1">Comparativa de couriers (puerta a puerta)</h2>
      <p class="text-caption text-grey-lighten-1 mb-4">
        Los couriers cobran por escalas de peso; el valor por kg es la escala de paquete chico.
        Donde figura «Consultar», el courier cotiza desde su propio sitio. Mirá las notas y el sitio
        oficial para el detalle por tramo. Tocá el nombre de un courier para ver su ficha: tarifa,
        un paquete de ejemplo, opiniones y cómo se compara con los demás.
        <template v-if="updatedLabel">
          <br /><strong>Tarifas actualizadas automáticamente el {{ updatedLabel }}.</strong>
        </template>
      </p>

      <!-- Desktop: table -->
      <div class="d-none d-md-block">
        <DataTableTools
          :headers="courierHeaders"
          noun="couriers"
          noun-gender="m"
          :items="couriers"
          class="couriers-table"
        >
          <template #item.name="{ item: c }">
            <NuxtLink
              v-if="courierLink(c.id)"
              :to="courierLink(c.id)"
              class="couriers-link cu-link"
            >
              {{ c.name }}
            </NuxtLink>
            <template v-else>{{ c.name }}</template>
          </template>
          <template #item.perKgUsd="{ item: c }">{{ rateLabel(c.perKgUsd) }}</template>
          <template #item.baseUsd="{ item: c }">{{ rateLabel(c.baseUsd) }}</template>
          <template #item.transit="{ item: c }">{{ c.transit ?? '—' }}</template>
          <template #item.rating="{ item: c }">
            <template v-if="c.rating != null">
              <span class="courier-stars" role="img" :aria-label="`${c.rating} de 5 según reseñas`">
                <StarGlyphs :value="c.rating" size="14" active-color="amber" color="grey" />
              </span>
              <small class="d-block text-grey-lighten-1">según reseñas</small>
            </template>
            <template v-else>—</template>
          </template>
          <template #item.website="{ item: c }">
            <a
              :href="c.source"
              target="_blank"
              rel="noopener noreferrer"
              class="couriers-link cu-link"
            >
              {{ hostOf(c.website) }}
            </a>
          </template>
        </DataTableTools>
        <ul class="couriers-notes">
          <li v-for="c in couriers" :key="c.id">
            <strong>{{ c.name }}:</strong> {{ c.note }}
          </li>
        </ul>
      </div>

      <!-- Mobile: stacked cards -->
      <div class="d-md-none">
        <div v-for="c in couriers" :key="c.id" class="courier-card">
          <div class="d-flex align-center justify-space-between ga-2 mb-1">
            <NuxtLink
              v-if="courierLink(c.id)"
              :to="courierLink(c.id)"
              class="text-subtitle-1 font-weight-bold couriers-link cu-link"
            >
              {{ c.name }}
            </NuxtLink>
            <span v-else class="text-subtitle-1 font-weight-bold">{{ c.name }}</span>
            <span class="courier-rate">
              {{ rateLabel(c.perKgUsd) }}<small v-if="c.perKgUsd != null">/kg</small>
            </span>
          </div>
          <div class="text-caption text-grey-lighten-1 mb-2">{{ c.modality }}</div>
          <dl class="courier-specs">
            <div>
              <dt>Cargo fijo</dt>
              <dd>{{ rateLabel(c.baseUsd) }}</dd>
            </div>
            <div>
              <dt>Demora</dt>
              <dd>{{ c.transit ?? '—' }}</dd>
            </div>
          </dl>
          <p v-if="c.note" class="text-caption text-grey-lighten-1 mb-2">{{ c.note }}</p>
          <div v-if="c.rating != null" class="mb-2">
            <span class="courier-stars" role="img" :aria-label="`${c.rating} de 5 según reseñas`">
              <StarGlyphs :value="c.rating" size="14" active-color="amber" color="grey" />
            </span>
            <small class="text-grey-lighten-1 ml-1">según reseñas</small>
            <p v-if="c.reviewsNote" class="text-caption text-grey-lighten-1 mb-0 mt-1">
              {{ c.reviewsNote }}
            </p>
          </div>
          <a
            :href="c.source"
            target="_blank"
            rel="noopener noreferrer"
            class="couriers-link cu-link text-caption"
          >
            {{ hostOf(c.website) }}
          </a>
        </div>
      </div>
    </VCard>

    <!-- What the "+10% ..." in the notes above actually is. The notes named it and nothing
         expanded it, so a reader met an acronym and no tax. -->
    <VAlert
      type="info"
      variant="tonal"
      density="comfortable"
      class="mt-4"
      icon="mdi-receipt-text-outline"
    >
      <p class="mb-1">
        <strong>
          El «+{{ POSTAL_SURCHARGE.ratePct }}% {{ POSTAL_SURCHARGE.label }}» de las notas es un solo
          tributo.
        </strong>
        Es la {{ POSTAL_SURCHARGE.name }}: {{ POSTAL_SURCHARGE.ratePct }}% sobre
        {{ POSTAL_SURCHARGE.base }}. {{ POSTAL_SURCHARGE.summary }}
      </p>
      <p class="mb-0">
        En la factura cada courier la escribe distinto —{{ surchargeAliases }}—, pero es el mismo
        cargo, no varios.
        <NuxtLink :to="localePath(POSTAL_SURCHARGE.faqPath)" class="couriers-link cu-link">
          Cómo se calcula y cómo controlarla en la factura</NuxtLink
        >. Fuente: {{ POSTAL_SURCHARGE.source }}.
      </p>
    </VAlert>

    <!-- Correo Uruguayo: the postal channel most guides forget -->
    <VCard variant="flat" class="couriers-section cu-panel mt-6 pa-5">
      <h2 class="cu-block-title mb-2">¿Y si llega por el Correo Uruguayo?</h2>
      <ProseText class="text-body-2 text-grey-lighten-1 mb-3"
        ><p>
          No todo llega por un courier privado. El envío estándar o gratis de AliExpress,
          <NuxtLink
            :to="localePath('/guias/comprar-en-shein-desde-uruguay')"
            class="couriers-link cu-link"
            >Shein</NuxtLink
          >, Temu y el correo común de Etsy o eBay entra como <strong>envío postal</strong> y te lo
          entrega el Correo Uruguayo.
        </p>
        <p>Puede ser de dos tipos:</p>
        <BulletList
          ><li>
            Envío <strong>exprés</strong>: los EMS y Casilla Mía, con seguimiento que empieza con E.
          </li>
          <li>
            Envío <strong>no exprés</strong>: las modalidades PP y SIMPLE, seguimiento de dos letras
            + nueve números + dos letras, tipo RJ284204981CN.
          </li></BulletList
        >
        <p>
          Ahí la declaración la hacés vos en la web del Correo, no la gestiona un courier.
        </p></ProseText
      >
      <ProseText class="text-body-2 text-grey-lighten-1 mb-0"
        ><p>
          Buena noticia: desde mayo de 2026 <strong>da igual el canal</strong> para el impuesto.
        </p>
        <BulletList
          ><li>
            <strong>Por qué:</strong> el Decreto 50/026 regula por igual a los operadores postales
            públicos y privados, así que el tope anual de US$ 800 y el régimen del 60% son los
            mismos para el Correo y para cualquier courier.
          </li>
          <li>
            <strong>Cuidado, eso sí:</strong>
            <NuxtLink :to="localePath('/franquicia-aduana-uruguay')" class="couriers-link cu-link">
              la página del Correo para declarar todavía publica un tope viejo de US$ 50 por envío
              no exprés</NuxtLink
            >, derogado desde el 1.º de mayo de 2026.
          </li></BulletList
        >
        <p>
          <NuxtLink
            :to="localePath('/declarar-compra-exterior-uruguay')"
            class="couriers-link cu-link"
          >
            Ver cómo declarar el paquete paso a paso.
          </NuxtLink>
        </p></ProseText
      >
    </VCard>

    <!-- Other options -->
    <VCard variant="flat" class="couriers-section cu-panel mt-6 pa-5">
      <h2 class="cu-block-title mb-3">Otras opciones</h2>
      <ul class="couriers-other">
        <li v-for="o in otherOptions" :key="o.name">
          <a
            :href="o.url"
            target="_blank"
            rel="noopener noreferrer"
            class="couriers-link cu-link"
            >{{ o.name }}</a
          >
          — {{ o.note }}
        </li>
      </ul>
    </VCard>

    <!-- Antes de comprar: this page used to dead-end into just the calculator -->
    <VCard variant="flat" class="couriers-section cu-panel mt-6 pa-5">
      <h2 class="cu-block-title mb-3">Antes de comprar</h2>
      <div class="d-flex flex-wrap ga-2">
        <VChip
          v-for="link in relatedPages"
          :key="link.to"
          :to="localePath(link.to)"
          color="primary"
          variant="tonal"
          size="small"
          link
        >
          <VIcon start size="small">{{ link.icon }}</VIcon>
          {{ link.label }}
        </VChip>
      </div>
    </VCard>

    <!-- Disclaimer -->
    <VAlert
      type="warning"
      variant="tonal"
      density="comfortable"
      class="mt-4"
      icon="mdi-alert-outline"
    >
      Las tarifas son <strong>de referencia</strong>, verificadas el {{ ratesVerifiedLabel }} a
      partir de los sitios oficiales de cada courier, y cambian con frecuencia. El precio por kilo
      no incluye el costo de despacho aduanero ni el {{ POSTAL_SURCHARGE.ratePct }}% de
      {{ POSTAL_SURCHARGE.label }}, que varios couriers suman aparte (mirá las notas de cada uno).
      Confirmá el precio exacto con tu courier antes de comprar. No es asesoramiento profesional. No
      tenemos afiliación con los couriers listados.
    </VAlert>

    <!-- Sources -->
    <VCard variant="flat" class="couriers-section cu-panel mt-4 pa-5">
      <h2 class="cu-block-title mb-2">
        <VIcon start size="small" color="primary">mdi-link-variant</VIcon>
        Fuentes y referencias
      </h2>
      <ul class="couriers-sources cu-links">
        <li v-for="(src, i) in sources" :key="'o' + i">
          <a :href="src.url" target="_blank" rel="noopener noreferrer">{{ src.label }}</a>
        </li>
        <li v-for="(src, i) in reviewSourcesList" :key="'r' + i">
          <a :href="src.url" target="_blank" rel="noopener noreferrer">{{ src.label }}</a>
        </li>
      </ul>
    </VCard>

    <!-- CTA -->
    <VCard class="cu-callout mt-6 pa-6 text-center" variant="flat">
      <h2 class="cu-block-title mb-2 text-white">¿Cuánto vas a pagar de impuestos?</h2>
      <p class="text-body-2 text-grey-lighten-1 mb-4">
        Usá la calculadora de impuestos de importación: franquicia anual de US$ 800, el IVA con su
        mínimo de US$ 20 por envío y el flete del courier por separado.
      </p>
      <VBtn
        :to="localePath('/herramientas/calculadora-impuestos-importacion')"
        color="primary"
        variant="elevated"
        class="cu-cta-btn"
      >
        <VIcon start>mdi-calculator</VIcon>
        Calcular impuestos de importación
      </VBtn>
    </VCard>
  </VContainer>
</template>

<script setup lang="ts">
import {
  COURIER_RATES_VERIFIED_AT,
  COURIERS,
  POSTAL_SURCHARGE,
  type Courier,
} from '~/utils/courierShipping'
import { directoriosHubListItem } from '~/utils/directorios'
import { courierPagePath } from '~/utils/entityPageSlugs'
import type { DataTableToolsHeader } from '~/utils/tableTools'

const localePath = useLocalePath()

/** The courier's own page (`/couriers-uruguay/<slug>`), localized; empty when it has none. */
function courierLink(id: string): string {
  const path = courierPagePath(id)
  return path ? localePath(path) : ''
}

// POSTAL_SURCHARGE is rendered straight into the template on purpose: the page must not own a
// second name for the 10%. Its disclaimer said "TSPU" while all seven notes said "TFSPU", so one
// tax read as two — and there is no sigla worth hardcoding here, only the module's.
/** «TSPU», «postal» o «URSEC» — the words the reader's own invoice uses, in one readable list. */
const surchargeAliases = computed(() => {
  const quoted = POSTAL_SURCHARGE.aliases.map(alias => `«${alias}»`)
  if (quoted.length < 2) return quoted.join('')
  return `${quoted.slice(0, -1).join(', ')} o ${quoted.at(-1)}`
})

/** dd/mm/yyyy for the seed-rate verification date, rendered from the constant, never retyped. */
const ratesVerifiedLabel = (() => {
  const [yyyy, mm, dd] = COURIER_RATES_VERIFIED_AT.split('-')
  return `${dd}/${mm}/${yyyy}`
})()

// Live data: the catalogue with daily-scraped rates layered on top. Falls back to the static
// seed (and SSRs from it) so the page renders even before the first scrape.
type ApiCourier = Courier & { scrapedAt?: string }
const { data: couriersData } = await useFetch<{ couriers: ApiCourier[]; updatedAt: string | null }>(
  '/api/couriers',
  { default: () => ({ couriers: COURIERS as ApiCourier[], updatedAt: null }) }
)
const couriers = computed<ApiCourier[]>(
  () => couriersData.value?.couriers ?? (COURIERS as ApiCourier[])
)
const updatedAt = computed(() => couriersData.value?.updatedAt ?? null)

/** Human date (es-UY) for the "actualizado" label. */
const updatedLabel = computed(() =>
  updatedAt.value
    ? new Date(updatedAt.value).toLocaleDateString('es-UY', {
        timeZone: siteTimeZone(updatedAt.value),
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null
)

/** Format a USD amount with Uruguayan locale: whole amounts bare, the rest with both decimals. */
function fmt(n: number): string {
  return n.toLocaleString('es-UY', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })
}

/** A rate cell: `US$ X` for published rates, `Consultar` when the courier only quotes online. */
function rateLabel(n: number | null): string {
  return n == null ? 'Consultar' : `US$ ${fmt(n)}`
}

/** Bare host (without scheme / www) for compact source links. */
function hostOf(url: string): string {
  return url
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
}

const courierHeaders: DataTableToolsHeader<ApiCourier>[] = [
  { title: 'Courier', key: 'name', cellProps: { class: 'cu-cell-title font-weight-medium' } },
  { title: 'Modalidad', key: 'modality', cellProps: { class: 'text-grey-lighten-1' } },
  { title: 'US$/kg (ref.)', key: 'perKgUsd', align: 'end', text: c => rateLabel(c.perKgUsd) },
  { title: 'Cargo fijo', key: 'baseUsd', align: 'end', text: c => rateLabel(c.baseUsd) },
  {
    title: 'Demora',
    key: 'transit',
    cellProps: { class: 'text-grey-lighten-1' },
    text: c => c.transit ?? '—',
  },
  {
    title: 'Reputación',
    key: 'rating',
    text: c => (c.rating != null ? `${c.rating} de 5 según reseñas` : '—'),
    sortValue: c => c.rating,
  },
  { title: 'Sitio', key: 'website', sortable: false, text: c => hostOf(c.website) },
]

// Internal destinations a courier reader needs next — this page used to link out to nothing but
// the calculator, a near dead-end at the exact moment someone is about to buy.
const relatedPages = [
  {
    label: 'Calculadora de impuestos de importación',
    to: '/herramientas/calculadora-impuestos-importacion',
    icon: 'mdi-calculator',
  },
  {
    label: 'Carrito de importación',
    to: '/herramientas/carrito-importacion',
    icon: 'mdi-cart-outline',
  },
  {
    label: 'Franquicia y aduana: ¿pagás IVA?',
    to: '/franquicia-aduana-uruguay',
    icon: 'mdi-scale-balance',
  },
  {
    label: 'Problemas con la aduana',
    to: '/problemas-con-la-aduana-uruguay',
    icon: 'mdi-package-variant-closed-remove',
  },
  {
    label: 'Cómo importar de AliExpress',
    to: '/guias/importar-de-aliexpress-a-uruguay',
    icon: 'mdi-cart-arrow-down',
  },
]

// Broader landscape, linked but not part of the per-kg estimator.
const otherOptions = [
  {
    name: 'Correo Uruguayo',
    url: 'https://www.correo.com.uy/tarifas',
    note: 'Operador postal oficial; tarifas oficiales y gestión del despacho ante Aduanas.',
  },
  {
    name: 'Logistika.US',
    url: 'https://logistika.us/puerta-a-puerta/',
    note: 'Aéreo puerta a puerta desde US$ 130 más por libra adicional; incluye seguro.',
  },
  {
    name: 'Tiendamia',
    url: 'https://tiendamia.com.uy',
    note: 'Marketplace (Amazon, eBay, Walmart) con envío y, en general, impuestos incluidos.',
  },
  {
    name: 'DHL / UPS / FedEx',
    url: 'https://www.dhl.com/uy-es/home/express.html',
    note: 'Couriers express internacionales; tarifa por cotización según peso y volumen.',
  },
]

// Deduplicated review sources across all couriers
const reviewSourcesList = computed(() => {
  const seen = new Set<string>()
  const out: Array<{ label: string; url: string }> = []
  for (const c of couriers.value) {
    for (const rs of c.reviewSources ?? []) {
      if (!seen.has(rs.url)) {
        seen.add(rs.url)
        out.push(rs)
      }
    }
  }
  return out
})

const sources = [
  {
    label: 'Dirección Nacional de Aduanas — Nuevo régimen de franquicias (mayo 2026)',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28455/1/innova.front/desde-el-1%C2%BA-de-mayo-comienza-a-regir-el-nuevo-regimen-de-franquicias-de-envios-postales-internacionales.html',
  },
  {
    label: 'MEF — Preguntas frecuentes sobre el régimen de envíos postales (franquicias)',
    url: 'https://www.gub.uy/ministerio-economia-finanzas/comunicacion/noticias/guia-preguntas-frecuentes-sobre-regimen-envios-postales-franquicias',
  },
  { label: 'Gripper — Tarifas', url: 'https://www.gripper.com.uy/tarifas' },
  {
    label: 'Envía Mi Compra — Servicios y tarifas',
    url: 'https://www.enviamicompra.com.uy/servicios-tarifas',
  },
  { label: 'Casilla Mía — Tarifas', url: 'https://www.casillamia.uy/Tarifas' },
  { label: 'Punto Mío', url: 'https://www.puntomio.uy' },
  { label: 'Correo Uruguayo — Tarifas', url: 'https://www.correo.com.uy/tarifas' },
  {
    label: 'Correo Uruguayo — Paquetes internacionales (pequeño paquete, EMS, encomienda)',
    url: 'https://www.correo.com.uy/paquetes-internacionales',
  },
  {
    label: 'Correo Uruguayo — Cómo declarar su compra u obsequio (envíos no exprés y EMS)',
    url: 'https://www.correo.com.uy/como-declarar-su-compra-u-obsequio',
  },
]

const canonicalUrl = 'https://cambio-uruguay.com/couriers-uruguay'
const title = 'Couriers en Uruguay: precio por kilo 2026'
const description =
  'Precio por kilo de 15 couriers de Miami a Uruguay en la escala de paquete chico, con su cargo de manejo y su demora. Gripper, Aerobox, Casilla Mía.'

defineOgImageComponent('Cambio', {
  title: 'Couriers en Uruguay',
  subtitle: 'Comparativa de tarifas puerta a puerta Miami → Uruguay',
  tag: 'GUÍA',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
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
        'couriers uruguay, comprar en el exterior uruguay, courier puerta a puerta, casillero miami uruguay, tarifas courier uruguay',
    },
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'ItemList',
            name: 'Couriers puerta a puerta en Uruguay',
            itemListElement: couriers.value.map((c, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: c.name,
              url: courierPagePath(c.id)
                ? `https://cambio-uruguay.com${courierPagePath(c.id)}`
                : c.website,
            })),
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              directoriosHubListItem(2),
              { '@type': 'ListItem', position: 3, name: 'Couriers en Uruguay', item: canonicalUrl },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.bg-gradient-couriers {
  background: var(--cu-band-fill);
}

/* Guard against any child (e.g. the share-buttons row) forcing a few px of horizontal scroll. */
.couriers-page {
  overflow-x: hidden;
}

.couriers-intro {
  max-width: 760px;
  line-height: 1.6;
}

/* Let the CTA label wrap inside the button instead of spilling out on narrow screens. */

.couriers-notes,
.couriers-other,
.couriers-sources {
  margin: 0;
  padding-left: 1.1rem;
}

.couriers-notes {
  margin-top: 16px;
}

.couriers-notes li,
.couriers-other li,
.couriers-sources li {
  margin-bottom: 0.4rem;
  font-size: var(--cu-font-list);
  color: rgba(255, 255, 255, 0.78);
  line-height: 1.6;
}

.couriers-link:hover,
.couriers-sources a:hover {
  text-decoration: var(--cu-link-hover, underline);
}

/* Mobile card layout for the courier comparison (replaces the table < md). */
.courier-card {
  background: rgba(var(--v-theme-on-surface), 0.04);
  border: 1px solid var(--cu-panel-stroke);
  border-radius: 12px;
  padding: 14px 16px;
}

.courier-card + .courier-card {
  margin-top: 12px;
}

.courier-rate {
  font-weight: 700;
  color: var(--cu-success-ink);
  white-space: nowrap;
}

.courier-rate small {
  font-weight: 500;
  color: rgba(255, 255, 255, 0.6);
}

.courier-specs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 0 0 8px;
}

.courier-specs dt {
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.5);
}

.courier-specs dd {
  margin: 0;
  font-size: var(--cu-font-list);
  font-weight: 600;
  color: rgba(255, 255, 255, 0.85);
}

.courier-stars {
  display: inline-flex;
  align-items: center;
  gap: 1px;
}

/* Light-mode text-contrast overrides (dark-first hardcoded whites → black at same alpha). */
.v-theme--light .couriers-notes li,
.v-theme--light .couriers-other li,
.v-theme--light .couriers-sources li {
  color: rgba(0, 0, 0, 0.78);
}

.v-theme--light .courier-rate small {
  color: rgba(0, 0, 0, 0.6);
}

.v-theme--light .courier-specs dt {
  color: rgba(0, 0, 0, 0.62);
}

.v-theme--light .courier-specs dd {
  color: rgba(0, 0, 0, 0.85);
}
</style>
