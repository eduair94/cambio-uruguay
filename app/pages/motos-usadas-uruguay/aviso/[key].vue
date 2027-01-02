<!--
THESIS: La ficha de UN aviso de moto usada: lo que dice el aviso, lo que dice su ficha en Mercado
Libre, cómo cambió su precio y cómo está contra la misma moto. Es la página de decidir, no la de
buscar: noindex, como la de autos, porque un aviso vence en semanas.
OWN-WORLD: La forma de /autos-usados-uruguay/<key> (galería a la izquierda, datos a la derecha,
ficha técnica, historia de precio, comparación, parecidas).
-->
<template>
  <VContainer class="py-6 py-md-10">
    <ListingTopbar :breadcrumbs="breadcrumbs">
      <ShareButtons
        v-if="moto"
        compact
        variant="tonal"
        color="link"
        :url="canonical"
        :text="`${motoName(moto)} ${moto.year}`"
        :description="`${motoKmLabel(moto.km)} · ${motoMoney(moto.price, moto.currency)}`"
      />
    </ListingTopbar>

    <template v-if="!data || !moto">
      <h1 class="cu-section-title mb-3">
        {{
          failureCode === 404
            ? 'Este aviso ya no está en el directorio'
            : 'No pudimos cargar el aviso'
        }}
      </h1>
      <p class="text-body-1 mb-4">
        {{
          failureCode === 404
            ? 'Los avisos de motos vencen o se venden rápido. Buscá motos parecidas en el directorio.'
            : 'Probá de nuevo en unos minutos.'
        }}
      </p>
      <VBtn color="primary" :to="localePath(MOTOS_PATH)">Ir al directorio</VBtn>
    </template>

    <template v-else>
      <!-- La que ya no se ofrece conserva su ficha: qué le pasó, y sin nada que sea para comprarla. -->
      <ClosedNotice v-if="closed" :closed="closed" rubro="motos" page="motos" class="mb-6" />
      <div class="moto-page__hero">
        <div class="moto-page__column">
          <DirectoryGallery
            v-model:index="photo"
            framed
            priority
            :pictures="gallery"
            :title="moto.title"
            no-photo-icon="mdi-motorbike"
            data-testid="moto-gallery"
          />
        </div>
        <div class="moto-page__column moto-page__data">
          <h1 class="cu-section-title cu-listing-title mb-1">
            {{ motoName(moto) }} {{ moto.year }}
          </h1>
          <p v-if="sellerTitle" class="text-body-2 text-medium-emphasis mb-2">
            Título del aviso: «{{ sellerTitle }}»
          </p>
          <MotosCompareLink v-if="!closed" :moto-key="moto.key" />
          <!-- Mismo aire arriba y abajo del precio que la ficha de autos (2026-12-03). -->
          <div class="d-flex flex-column ga-1 my-3" data-testid="moto-price-block">
            <p v-if="closed" class="text-body-2 text-medium-emphasis ma-0">
              Último precio que pedía
            </p>
            <p class="cu-listing-price ma-0">{{ motoMoney(moto.price, moto.currency) }}</p>
            <p v-if="moto.priceConverted" class="text-body-2 text-medium-emphasis ma-0">
              ≈ {{ motoUsd(moto.priceUsd) }} a la cotización del día
            </p>
          </div>
          <p v-if="moto.priceDrop" class="text-body-2 mb-2">
            Bajó de {{ motoMoney(moto.priceDrop.from, moto.priceDrop.currency) }} el
            {{ motoLongDate(moto.priceDrop.since) }}.
          </p>
          <VTable density="compact" class="mb-4">
            <tbody>
              <tr>
                <th scope="row">Modelo</th>
                <td>
                  <NuxtLink v-if="data.model" :to="localePath(`${MOTOS_PATH}/${data.model.slug}`)">
                    {{ motoName(moto) }}
                  </NuxtLink>
                  <template v-else>{{
                    moto.model === MOTO_NO_MODEL
                      ? `${moto.brand} (sin modelo informado)`
                      : motoName(moto)
                  }}</template>
                </td>
              </tr>
              <tr>
                <th scope="row">Año</th>
                <td>{{ moto.year }}</td>
              </tr>
              <tr>
                <th scope="row">Kilómetros</th>
                <td>{{ motoKmLabel(moto.km) }}</td>
              </tr>
              <tr data-testid="moto-displacement">
                <th scope="row">Cilindrada</th>
                <td>
                  <template v-if="displacement">
                    <strong>{{ displacement }}</strong>
                    <span class="d-block text-body-2 text-medium-emphasis">
                      {{ motoDisplacementSource(moto) }}
                    </span>
                  </template>
                  <template v-else>No informada</template>
                </td>
              </tr>
              <tr v-if="moto.type">
                <th scope="row">Tipo</th>
                <td>{{ motoTypeLabel(moto.type) }}</td>
              </tr>
              <tr v-if="moto.fuel">
                <th scope="row">Motor</th>
                <td>
                  {{ [motoFuelLabel(moto.fuel), moto.specs?.engine].filter(Boolean).join(' · ') }}
                </td>
              </tr>
              <tr v-if="moto.color">
                <th scope="row">Color</th>
                <td>{{ MOTO_COLOR_LABEL[moto.color] ?? moto.color }}</td>
              </tr>
              <tr>
                <th scope="row">Ubicación</th>
                <td>
                  {{ [moto.neighborhood, moto.department].filter(Boolean).join(', ') || '—' }}
                </td>
              </tr>
              <tr v-if="moto.sellerType">
                <th scope="row">Vende</th>
                <td>{{ MOTO_SELLER_LABEL[moto.sellerType] }}</td>
              </tr>
              <tr>
                <th scope="row">Fuente</th>
                <td>{{ moto.sourceName }}</td>
              </tr>
              <tr v-if="publishedAt" data-testid="moto-published">
                <th scope="row">Publicado</th>
                <td><PublishedText :at="publishedAt" /></td>
              </tr>
              <tr>
                <th scope="row">Visto por primera vez</th>
                <td>{{ motoLongDate(moto.firstSeen) }}</td>
              </tr>
              <tr>
                <th scope="row">Última lectura</th>
                <td>{{ motoLongDate(moto.lastSeen) }}</td>
              </tr>
            </tbody>
          </VTable>

          <VAlert
            v-if="moto.currencyInferred"
            type="info"
            variant="outlined"
            density="compact"
            class="mb-3"
          >
            El aviso no dice la moneda: la dedujimos comparando con la misma moto en Mercado Libre.
          </VAlert>
          <section v-if="risks.length" class="moto-declared mb-4" data-testid="moto-risks">
            <h2 class="cu-block-title mb-2">
              {{ closed ? 'Lo que decía el aviso' : 'Lo que declara este aviso' }}
            </h2>
            <div v-for="risk in risks" :key="risk.category" class="mb-3">
              <p class="text-body-2 font-weight-bold mb-1">
                {{ MOTO_RISK_GUIDE[risk.category]?.label ?? risk.category }}
              </p>
              <blockquote class="moto-declared__quote mb-1">
                <q>{{ risk.quote }}</q>
                <span class="text-caption text-medium-emphasis">
                  — {{ risk.from === 'title' ? 'título del aviso' : 'descripción del aviso' }}
                </span>
              </blockquote>
              <p v-if="MOTO_RISK_GUIDE[risk.category]" class="text-body-2 mb-0">
                {{ MOTO_RISK_GUIDE[risk.category].meaning }}
                <strong v-if="!closed">{{ MOTO_RISK_GUIDE[risk.category].check }}</strong>
              </p>
            </div>
            <p class="text-body-2 mb-0">Lo dice el vendedor, no nosotros.</p>
          </section>

          <div class="d-flex flex-wrap ga-2 cu-actions">
            <VBtn
              v-if="safePermalink"
              color="primary"
              :href="safePermalink"
              target="_blank"
              rel="nofollow noopener"
              append-icon="mdi-open-in-new"
            >
              Ver aviso en {{ moto.sourceName }}
            </VBtn>
            <VBtn
              v-if="data.model"
              variant="outlined"
              :to="localePath(`${MOTOS_PATH}/${data.model.slug}`)"
            >
              Precios de la {{ motoName(moto) }}
            </VBtn>
          </div>
          <DirectoryAdvertPhone
            v-if="!closed"
            :href="moto.permalink"
            :title="moto.title"
            class="mt-6"
          />
        </div>
        <!-- En escritorio, debajo de las fotos: esa columna termina mucho antes que los datos. En el
             teléfono, después de ellos. -->
        <section v-if="sellerText" class="moto-page__column" data-testid="moto-description">
          <h2 class="cu-block-title mb-4">Descripción del aviso</h2>
          <ListingDescription :text="sellerText" :source="moto.sourceName" />
        </section>
      </div>

      <!-- La unidad intermedia, en el primer corte después de lo que la persona vino a ver (fotos,
           precio, datos), como en la ficha de autos. -->
      <AdSlot placement="in-article" />

      <section v-if="specRows.length" class="mt-8" data-testid="moto-specs">
        <h2 class="cu-block-title mb-1">Ficha técnica</h2>
        <p class="text-body-2 text-medium-emphasis mb-4">
          Según la ficha del aviso en {{ moto.sourceName }}, leída el
          {{ motoLongDate(moto.specs?.readAt) }}. La cargó el vendedor; no la verificamos.
        </p>
        <VTable density="compact">
          <tbody>
            <tr v-for="row in specRows" :key="row.label">
              <th scope="row">{{ row.label }}</th>
              <td>{{ row.value }}</td>
            </tr>
          </tbody>
        </VTable>
      </section>

      <section v-if="data.priceHistory" class="mt-8" data-testid="moto-price-history">
        <h2 class="cu-block-title mb-2">Cómo cambió el precio de este aviso</h2>
        <PriceHistoryBlock
          id="moto-price-history"
          :series="data.priceHistory"
          title="Lo que pidió este vendedor"
        />
      </section>

      <DirectoryInterest
        v-if="!closed"
        directory="motos"
        :item="moto.key"
        :links="[moto.permalink]"
        class="mt-8"
      />

      <section class="mt-8" data-testid="moto-price-position">
        <h2 class="cu-block-title mb-2">¿Cómo está el precio?</h2>
        <p v-if="yearPosition && data.yearBand" class="text-body-1">
          Para la {{ motoName(moto) }} {{ moto.year }} hay {{ data.yearBand.n }} avisos comparables:
          la mitad pide menos de <strong>{{ motoUsd(data.yearBand.median) }}</strong> y el rango
          central va de {{ motoUsd(data.yearBand.p25) }} a {{ motoUsd(data.yearBand.p75) }}.
          {{ closed ? 'Este aviso pedía' : 'Este aviso pide' }} {{ motoUsd(moto.priceUsd) }}:
          {{ positionText(yearPosition) }}.
        </p>
        <p v-else-if="modelPosition && data.model?.band" class="text-body-1">
          No hay avisos suficientes de la {{ motoName(moto) }} {{ moto.year }} para comparar el
          mismo año. Contra todos los años del modelo ({{ data.model.band.n }} avisos), la mediana
          es <strong>{{ motoUsd(data.model.band.median) }}</strong> y el rango central va de
          {{ motoUsd(data.model.band.p25) }} a {{ motoUsd(data.model.band.p75) }};
          {{ closed ? 'este aviso pedía' : 'este aviso pide' }}
          {{ motoUsd(moto.priceUsd) }} ({{ positionText(modelPosition) }}). Ojo: mezcla años
          distintos.
        </p>
        <p v-else class="text-body-1">
          Todavía no hay avisos suficientes de este modelo para decir si el precio está alto o bajo:
          preferimos no comparar contra dos o tres avisos.
        </p>
        <p v-if="data.model?.annualDrop != null" class="text-body-2 text-medium-emphasis mb-0">
          En el catálogo, la {{ motoName(moto) }} pierde alrededor de
          {{ Math.round(data.model.annualDrop * 10) / 10 }} % por cada año de antigüedad.
        </p>
      </section>

      <section v-if="data.similar.length" class="mt-8">
        <h2 class="cu-block-title mb-3">Otras {{ motoName(moto) }} publicadas</h2>
        <div class="cu-listing-grid">
          <MotosListingCard v-for="other in data.similar" :key="other.key" :moto="other" />
        </div>
      </section>

      <p v-if="closed" class="text-body-2 text-medium-emphasis mt-8">
        Datos del aviso que estuvo publicado en {{ moto.sourceName }}. Es el precio que pedía; por
        cuánto se cerró no lo publica nadie.
      </p>
      <p v-else class="text-body-2 text-medium-emphasis mt-8">
        Datos del aviso publicado en {{ moto.sourceName }}. Es un precio pedido, no una tasación;
        confirmá estado, papeles y deudas de la moto antes de pagar.
      </p>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import {
  MOTOS_PATH,
  MOTO_COLOR_LABEL,
  MOTO_NO_MODEL,
  MOTO_RISK_GUIDE,
  MOTO_SELLER_LABEL,
  motoAvisoPath,
  motoDisplacementSource,
  motoDisplacementText,
  motoFuelLabel,
  motoKmLabel,
  motoLongDate,
  motoMoney,
  motoName,
  motoPricePosition,
  motoSafePermalink,
  motoSellerTitle,
  motoTypeLabel,
  motoUsd,
  type MotoAvisoResponse,
} from '~/utils/motos'
import { closedPage } from '~/utils/closedPages'
import { closedLinkWorks } from '~/utils/closedScope'
import { facebookGallery } from '~/utils/facebookItem'

// Una clave con forma imposible es un 404 ANTES de tocar la base. La macro sólo ve imports, nunca
// constantes del `<script setup>` (la trampa que documenta `carKeyValid`).
definePageMeta({
  validate: async route => {
    const motos = await import('~/utils/motos')
    return motos.motoAvisoKeyValid(String(route.params.key ?? ''))
  },
})

const route = useRoute()
const localePath = useLocalePath()
const key = computed(() => String(route.params.key || ''))
const { data, error } = await useAsyncData<MotoAvisoResponse>(
  () => `moto-aviso-${key.value}`,
  () => $fetch<MotoAvisoResponse>(`/api/motos/aviso/${encodeURIComponent(key.value)}`)
)
const failureCode = computed(() => {
  const failure = error.value as { statusCode?: number; data?: { statusCode?: number } } | null
  return failure?.statusCode === 404 || failure?.data?.statusCode === 404 ? 404 : 503
})
if (import.meta.server && (error.value || !data.value)) {
  const event = useRequestEvent()
  if (event) {
    setResponseStatus(event, failureCode.value)
    useResponseHeader('cache-control').value = 'no-store, max-age=0'
  }
}

// Todo lo que cuelga del aviso sigue vivo con `moto === null` (aviso vencido): una lectura ansiosa
// adentro de setup convierte el 404 en un 500 (medido en autos el 22/9/2026).
const moto = computed(() => data.value?.moto ?? null)
/** Qué le pasó, si ya no se ofrece. */
const closed = computed(() => moto.value?.closed ?? null)
// Un aviso de Facebook trae en la tarjeta UNA foto de 261 px: las copiadas de su ficha (960 px,
// todas) la reemplazan y viajan con el aviso, así la galería sale entera en el HTML. Uno sin leer se
// pide desde el navegador, que es lo que lo pone en la cola (docs/app/FB_FOTOS.md).
const facebook = useFacebookItem(
  () => moto.value?.permalink,
  () => true,
  () => data.value?.facebook
)
/** Sólo Facebook lo dice, y se sabe aunque la ficha del aviso todavía no se haya leído. */
const publishedAt = computed(() => (facebook.value ?? data.value?.facebook)?.publishedAt ?? null)
/** Lo que escribió el vendedor: el de un aviso de Facebook llega con sus fotos. */
const sellerText = computed(() => data.value?.description || facebook.value?.description || null)
const gallery = computed(() => {
  const own = moto.value?.pictures ?? []
  return facebookGallery(
    own.length ? own : moto.value?.picture ? [moto.value.picture] : [],
    facebook.value
  )
})
// Otra galería (las fotos copiadas de Facebook llegan después) empieza en su primera foto.
const photo = ref(0)
watch(gallery, () => {
  photo.value = 0
})
const displacement = computed(() => (moto.value ? motoDisplacementText(moto.value) : null))
const sellerTitle = computed(() => (moto.value ? motoSellerTitle(moto.value) : null))
const risks = computed(() => moto.value?.risks ?? [])
/** El enlace al aviso original, sólo si es de una fuente conocida (ML Uruguay o Marketplace). */
const safePermalink = computed(() =>
  closed.value && !closedLinkWorks(closed.value) ? '' : motoSafePermalink(moto.value?.permalink)
)

const yesNo = (value: boolean | null | undefined) => (value == null ? null : value ? 'Sí' : 'No')
const specRows = computed(() => {
  const specs = moto.value?.specs
  if (!specs) return []
  return [
    { label: 'Motor', value: specs.engine },
    { label: 'Potencia', value: specs.power },
    { label: 'Transmisión', value: specs.transmission },
    { label: 'Velocidades', value: specs.gears ? String(specs.gears) : null },
    { label: 'Frenos', value: specs.brakes },
    { label: 'Único dueño', value: yesNo(specs.uniqueOwner) },
    { label: 'Acepta permuta', value: yesNo(specs.tradeIn) },
    { label: 'Precio negociable', value: yesNo(specs.negotiable) },
  ].filter((row): row is { label: string; value: string } => !!row.value)
})

const yearPosition = computed(() =>
  moto.value ? motoPricePosition(moto.value.priceUsd, data.value?.yearBand ?? null) : null
)
const modelPosition = computed(() =>
  moto.value ? motoPricePosition(moto.value.priceUsd, data.value?.model?.band ?? null) : null
)
function positionText(position: { tier: 'bajo' | 'centro' | 'alto'; vsMedian: number }): string {
  const pct = Math.abs(position.vsMedian)
  if (position.tier === 'bajo') return `${pct} % debajo de la mediana, por debajo del rango central`
  if (position.tier === 'alto') return `${pct} % arriba de la mediana, por encima del rango central`
  if (pct === 0) return 'justo en la mediana'
  return `${pct} % ${position.vsMedian < 0 ? 'debajo' : 'arriba'} de la mediana, dentro del rango central`
}

const breadcrumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: 'Motos usadas', to: localePath(MOTOS_PATH) },
  ...(closed.value
    ? [{ title: 'Vendidas y retiradas', to: localePath(closedPage('motos').path) }]
    : []),
  ...(data.value?.model
    ? [
        {
          title: `${data.value.model.brand} ${data.value.model.model}`,
          to: localePath(`${MOTOS_PATH}/${data.value.model.slug}`),
        },
      ]
    : []),
  { title: moto.value ? `${motoName(moto.value)} ${moto.value.year}` : 'Aviso' },
])

const canonical = computed(() => `https://cambio-uruguay.com${motoAvisoPath(key.value)}`)
const title = computed(() =>
  moto.value ? `${motoName(moto.value)} ${moto.value.year} usada` : 'Aviso de moto usada'
)
const description = computed(() =>
  moto.value
    ? closed.value
      ? `${motoName(moto.value)} ${moto.value.year}, ${motoKmLabel(moto.value.km)}: ya no se ofrece. Pedía ${motoMoney(moto.value.price, moto.value.currency)}.`
      : `${moto.value.brand} ${moto.value.model} ${moto.value.year}, ${motoKmLabel(moto.value.km)}: ${motoMoney(moto.value.price, moto.value.currency)}. Comparada contra la misma moto en Uruguay.`
    : 'Aviso de moto usada en Uruguay.'
)
useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  // Un aviso vence en semanas: la página ayuda a decidir, no pertenece al índice.
  robots: 'noindex, follow',
})
// Una tarjeta estática para todos los avisos, como autos: dibujar una por aviso y por idioma es el
// costo a evitar en páginas noindex que vencen en semanas. og-motos.png es 1200×630.
defineOgImage({ url: '/img/og-motos.png', width: 1200, height: 630 })
useHead(() => ({
  link: [{ rel: 'canonical', href: canonical.value }],
  script: moto.value
    ? [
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
                    name: 'Inicio',
                    item: 'https://cambio-uruguay.com/',
                  },
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: 'Motos usadas',
                    item: `https://cambio-uruguay.com${MOTOS_PATH}`,
                  },
                  ...(data.value?.model
                    ? [
                        {
                          '@type': 'ListItem',
                          position: 3,
                          name: `${data.value.model.brand} ${data.value.model.model}`,
                          item: `https://cambio-uruguay.com${MOTOS_PATH}/${data.value.model.slug}`,
                        },
                      ]
                    : []),
                  {
                    '@type': 'ListItem',
                    position: data.value?.model ? 4 : 3,
                    name: moto.value.title,
                    item: canonical.value,
                  },
                ],
              },
              {
                '@type': 'Vehicle',
                name: moto.value.title,
                brand: { '@type': 'Brand', name: moto.value.brand },
                model: moto.value.model,
                vehicleModelDate: String(moto.value.year),
                ...(moto.value.km != null
                  ? {
                      mileageFromOdometer: {
                        '@type': 'QuantitativeValue',
                        value: moto.value.km,
                        unitCode: 'KMT',
                      },
                    }
                  : {}),
                ...(gallery.value[0] ? { image: gallery.value[0] } : {}),
                // Ya no hay oferta que declarar.
                ...(closed.value
                  ? {}
                  : {
                      offers: {
                        '@type': 'Offer',
                        price: moto.value.price,
                        priceCurrency: moto.value.currency,
                        itemCondition: 'https://schema.org/UsedCondition',
                        url: canonical.value,
                      },
                    }),
              },
            ],
          }),
        },
      ]
    : [],
}))
</script>

<style scoped>
/* La cita del vendedor como en la ficha de autos: texto y procedencia apilados, sin adornos. */
.moto-declared__quote {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.moto-page__hero {
  display: grid;
  gap: 24px;
}
.moto-page__column {
  min-width: 0;
}
@media (min-width: 960px) {
  .moto-page__hero {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto 1fr;
  }
  .moto-page__data {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
}
</style>
