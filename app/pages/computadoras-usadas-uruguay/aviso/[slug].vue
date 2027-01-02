<!--
THESIS: La ficha de UN aviso de computadora o pieza usada: lo que dice el aviso, de dónde salió cada
dato, lo que sale hoy cada pieza nueva y usada, y cómo está el precio contra eso y contra avisos
iguales. Es la página de decidir, no la de buscar: noindex, como la de autos y motos, porque un
aviso de Marketplace vence en días.
OWN-WORLD: La forma de /autos-usados-uruguay/<key> (rediseño del 25/12/2026): arriba lo que decide
—fotos, qué tiene adentro, precio con su veredicto, el paso siguiente y cómo está ese precio—; bajo
las fotos, lo que dice el aviso; después el desglose pieza por pieza y las parecidas.
-->
<template>
  <VContainer class="pc-page py-6 py-md-10">
    <ListingTopbar :breadcrumbs="breadcrumbs">
      <ShareButtons
        v-if="computer"
        compact
        variant="tonal"
        color="link"
        :url="canonical"
        :text="computer.title"
        :description="price.main"
      />
    </ListingTopbar>

    <template v-if="!data || !computer">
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
            ? 'Los avisos de computadoras usadas vencen o se venden rápido. Buscá otras parecidas en el directorio.'
            : 'Probá de nuevo en unos minutos.'
        }}
      </p>
      <VBtn color="primary" :to="localePath(COMPUTADORAS_PATH)">Ir al directorio</VBtn>
    </template>

    <template v-else>
      <!-- Una que ya no se ofrece conserva su ficha, con lo que decía mientras estuvo publicada. -->
      <ClosedNotice
        v-if="closed"
        :closed="closed"
        rubro="computadoras"
        page="computadoras"
        class="mb-6"
      />
      <div class="pc-page__hero">
        <div class="pc-page__media">
          <DirectoryGallery
            v-model:index="photo"
            framed
            priority
            :pictures="gallery"
            :title="computer.title"
            no-photo-icon="mdi-laptop"
            data-testid="pc-gallery"
          />
        </div>

        <div class="pc-page__summary">
          <header class="pc-page__heading">
            <div class="cu-keep-together">
              <p class="cu-eyebrow">{{ kindLine }}</p>
              <h1 class="cu-section-title cu-listing-title">{{ computer.title }}</h1>
            </div>
            <ListingKeyFacts :facts="keyFacts" label="Qué tiene adentro" />
          </header>

          <div ref="priceEl" class="pc-page__price" data-testid="pc-price-block">
            <p v-if="closed" class="pc-page__price-note">Último precio que pedía</p>
            <p class="cu-listing-price ma-0">{{ price.main }}</p>
            <p v-if="price.usd" class="pc-page__price-note">
              {{ price.usd }} a la cotización de la corrida
            </p>
            <div v-if="verdict || ratioText" class="pc-page__verdict">
              <ComputadorasVerdictBadge v-if="verdict" :listing="computer" />
              <p v-if="ratioText" class="pc-page__verdict-text" data-testid="pc-ratio">
                {{ ratioText }}
              </p>
            </div>
          </div>

          <!-- Lo que hay que saber antes de escribirle al vendedor. El estado del aviso (vendido,
               reservado, pausado) va acá, primero. -->
          <div v-if="computer.currencyInferred || faults" class="pc-page__notices">
            <VAlert
              v-if="faults"
              type="warning"
              variant="tonal"
              density="compact"
              data-testid="pc-faults"
            >
              {{ faults }}
            </VAlert>
            <VAlert
              v-if="computer.currencyInferred"
              type="info"
              variant="tonal"
              density="compact"
              data-testid="pc-currency-inferred"
            >
              Precio leído en dólares: Facebook marca los precios en pesos por defecto, y este monto
              sólo cierra en dólares. Por eso este aviso no entra en ninguna comparación.
            </VAlert>
          </div>

          <div ref="actionsEl" class="cu-actions">
            <VBtn
              v-if="safePermalink"
              color="primary"
              class="cu-cta-btn"
              :href="safePermalink"
              target="_blank"
              rel="nofollow noopener"
              append-icon="mdi-open-in-new"
            >
              Ver en {{ COMPUTER_SOURCE_LABEL[computer.source] }}
            </VBtn>
            <VBtn variant="outlined" class="cu-cta-btn" :to="localePath(COMPUTADORAS_PATH)">
              Volver al directorio
            </VBtn>
          </div>
          <DirectoryAdvertPhone v-if="!closed" :href="computer.url" :title="computer.title" />

          <!-- ── Cómo está el precio ──────────────────────────────────────────── -->
          <SurfaceCard id="precio" class="pc-page__position" data-testid="pc-price-position">
            <h2 class="cu-block-title mb-4">¿Cómo está el precio?</h2>
            <!-- La oportunidad va primero: es la conclusión más fuerte que la página hace de un aviso,
               y por eso viene con su referencia en números y con el enlace a cómo se decide. -->
            <VAlert
              v-if="deal"
              color="success"
              density="compact"
              class="mb-4"
              data-testid="pc-opportunity-detail"
            >
              <p class="mb-1">
                <strong>Oportunidad: {{ deal.text }}</strong>
                <span class="text-medium-emphasis"> · {{ deal.tier }}</span>
              </p>
              <p v-if="dealDetail" class="text-body-2 mb-1">{{ dealDetail }}</p>
              <div v-if="comparablesSource">
                <DirectoryComparablesButton :source="comparablesSource" />
              </div>
              <p class="text-body-2 mb-0">
                No es una tasación: probala antes de pagar.
                <NuxtLink :to="localePath(COMPUTER_OPPORTUNITIES_PATH)">
                  Cómo se eligen las oportunidades
                </NuxtLink>
              </p>
            </VAlert>
            <p v-if="verdict && ratioText" class="text-body-1">
              <strong>{{ verdict }}.</strong> {{ ratioText }}
              {{ verdictNote }}
            </p>
            <!-- Contra las piezas NUEVAS hay cociente pero no veredicto (24/11/2026): una PC usada casi
               siempre pide menos que armarla nueva, así que decirlo como veredicto sería decir lo obvio
               con tono de hallazgo. Se publica la cifra y se dice por qué no hay más. -->
            <p v-else-if="ratioText" class="text-body-1" data-testid="pc-ratio-new">
              {{ ratioText }} Sin veredicto: a alguna pieza le falta el precio usado, y contra
              piezas nuevas una usada casi siempre sale más barata.
            </p>
            <p v-else-if="computer.currencyInferred" class="text-body-1">
              No lo comparamos: la moneda del precio la dedujimos nosotros y podría no ser la del
              vendedor.
            </p>
            <p v-else-if="computer.faults?.length" class="text-body-1">
              No lo comparamos: el aviso declara una falla, y una máquina que no anda no se compara
              contra piezas que sí.
            </p>
            <p v-else class="text-body-1">
              Todavía no podemos compararlo: a alguna pieza le falta precio o identidad exacta (un
              total con piezas de menos daría un número más bajo que el real), o no hay suficientes
              avisos iguales para una mediana.
            </p>
            <div v-if="!deal && verdict && comparablesSource" class="mb-3">
              <DirectoryComparablesButton :source="comparablesSource" />
            </div>
            <p
              v-if="comparablesText && !comparablesIsReference"
              class="text-body-1"
              data-testid="pc-comparables"
            >
              {{ comparablesText }}.
              <span class="text-medium-emphasis">
                <template v-if="closed">
                  Son precios pedidos en otros avisos mientras éste estuvo publicado, sin contar los
                  de moneda deducida.
                </template>
                <template v-else>
                  Son precios pedidos en otros avisos vigentes, sin contar los de moneda deducida.
                </template>
              </span>
            </p>
            <p v-if="sameNewText" class="text-body-1" data-testid="pc-same-new">
              {{ sameNewText }}.
            </p>
          </SurfaceCard>
        </div>

        <!-- En escritorio, bajo las fotos: la columna de al lado lleva el precio y su análisis juntos.
             Hasta el 27/12/2026 el análisis era una segunda fila y empezaba donde terminaba ésta,
             colgado lejos del precio que explica. -->
        <div class="pc-page__detail">
          <FactsGrid :facts="advertFacts" data-testid="pc-advert-facts" />

          <!-- La unidad intermedia, en el primer corte después de lo que la persona vino a ver (foto,
               precio, datos), como en la ficha de motos. -->
          <AdSlot placement="in-article" />

          <!-- ── Lo que dice el aviso ─────────────────────────────────────────── -->
          <section class="pc-page__specs" data-testid="pc-specs">
            <h2 class="cu-block-title mb-1">Lo que dice el aviso</h2>
            <p class="text-body-2 text-medium-emphasis mb-4">
              Leído {{ computer.detailRead ? 'del título y de la descripción' : 'del título' }} del
              aviso{{ computer.photoRead?.fields?.length ? ' y de sus fotos' : '' }}. Es lo que
              publicó el vendedor: no lo verificamos.
            </p>
            <VTable v-if="specRows.length" class="pc-specs__table cu-mobile-cards">
              <tbody>
                <tr v-for="row in specRows" :key="row.label">
                  <th scope="row">{{ row.label }}</th>
                  <td>
                    {{ row.value }}
                    <span v-if="row.detail" class="pc-specs__detail">{{ row.detail }}</span>
                  </td>
                </tr>
              </tbody>
            </VTable>
            <p
              v-if="computer.photoRead?.fields?.length"
              class="text-body-2 text-medium-emphasis mt-3 mb-0"
              data-testid="pc-photo-read"
            >
              Lo marcado «leído en una foto» no está en el texto del aviso: lo transcribió una IA de
              una de sus fotos (una captura del sistema, una etiqueta o una factura) y puede tener
              errores.
              <a
                v-if="photoReadUrl"
                :href="photoReadUrl"
                target="_blank"
                rel="noopener"
                class="cu-link"
              >
                Ver la foto
              </a>
            </p>
            <p v-if="!specRows.length" class="text-body-1">
              El aviso no dice qué tiene adentro: ni procesador, ni memoria, ni disco.
              <template v-if="!closed">Preguntalo antes de comparar el precio.</template>
            </p>
          </section>
        </div>
      </div>

      <!-- Las palabras del vendedor, a todo el ancho: dentro de la columna de las fotos, un texto largo
           dejaba la del precio vacía. -->
      <section v-if="sellerText" class="pc-page__section" data-testid="pc-description">
        <h2 class="cu-block-title mb-4">Descripción del aviso</h2>
        <ListingDescription :text="sellerText" :source="COMPUTER_SOURCE_LABEL[computer.source]" />
      </section>

      <DirectoryInterest
        v-if="!closed"
        directory="computadoras"
        :item="computer.slug"
        :links="[computer.url]"
        class="pc-page__section"
      />

      <!-- ── Qué juegos corre ─────────────────────────────────────────────── -->
      <ComputadorasGameCheck
        v-if="computer.kindGroup === 'computer' && computer.performance"
        :key="computer.slug"
        :slug="computer.slug"
        :closed="Boolean(closed)"
        class="pc-page__section"
      />

      <!-- ── Prendida todo el día ─────────────────────────────────────────── -->
      <section v-if="powerRows.length" class="pc-page__section" data-testid="pc-server-section">
        <h2 class="cu-block-title mb-1">¿Cuánta luz gasta prendida las 24 horas?</h2>
        <p class="text-body-2 text-medium-emphasis mb-4">
          Es una estimación nuestra por el tipo de equipo, el procesador, la placa y los discos, no
          una medición. Va sin monitor y con la tarifa residencial de
          <NuxtLink :to="localePath('/factura-de-ute-uruguay')">UTE</NuxtLink>.
        </p>
        <FactTable
          caption="Consumo y gasto de luz estimados"
          :headers="powerHeaders"
          :items="powerRows"
        />
        <p v-if="serverText" class="text-body-1 mt-4 mb-1" data-testid="pc-server-score">
          Como servidor en casa: <strong>{{ serverText }}</strong>
          <span class="text-medium-emphasis"> ({{ serverBreakdown }})</span>
        </p>
        <p v-if="serverAdvice" class="text-body-2 text-medium-emphasis mb-0">{{ serverAdvice }}</p>
      </section>

      <!-- ── Lo que sale cada pieza ───────────────────────────────────────── -->
      <section
        v-if="computer.kind === 'desktop' && computer.valuation?.parts?.length"
        class="pc-page__section"
        data-testid="pc-valuation-section"
      >
        <h2 class="cu-block-title mb-1">
          {{ closed ? '¿Cuánto salía armarla?' : '¿Cuánto saldría armarla hoy?' }}
        </h2>
        <p class="text-body-2 text-medium-emphasis mb-4">
          <template v-if="closed">
            Cada pieza que se leyó del aviso, con lo que salía nueva y usada mientras estuvo
            publicado.
          </template>
          <template v-else>
            Cada pieza que se leyó del aviso, con lo que sale hoy nueva y usada.
          </template>
          Tocá una pieza para verla en la tabla de componentes.
        </p>
        <ComputadorasPartsBreakdown :valuation="computer.valuation" :parts="data.parts" />
      </section>
      <section
        v-else-if="computer.kindGroup === 'part' && computer.valuation?.parts?.length"
        class="pc-page__section"
        data-testid="pc-valuation-section"
      >
        <h2 class="cu-block-title mb-1">
          {{ closed ? '¿Cuánto salía esta pieza?' : '¿Cuánto sale esta pieza hoy?' }}
        </h2>
        <p class="text-body-2 text-medium-emphasis mb-4">
          <template v-if="closed">
            La misma pieza, nueva y usada, mientras el aviso estuvo publicado.
          </template>
          <template v-else>
            La misma pieza, nueva y usada, en lo que se publicó hoy en Uruguay.
          </template>
        </p>
        <ComputadorasPartsBreakdown
          :valuation="computer.valuation"
          :parts="data.parts"
          :totals="false"
          :caption="closed ? 'Lo que salía la misma pieza' : 'Lo que sale hoy la misma pieza'"
        />
      </section>

      <section v-if="data.similar.length" class="pc-page__section">
        <h2 class="cu-block-title mb-3">{{ similarTitle }}</h2>
        <div class="cu-listing-grid pc-grid">
          <ComputadorasListingCard
            v-for="other in data.similar"
            :key="other.slug"
            :computer="other"
          />
        </div>
      </section>

      <p v-if="closed" class="pc-page__method" data-testid="pc-method-note">
        Los precios de las piezas son medianas de mientras el aviso estuvo publicado: nuevas, de las
        ofertas de Mercado Libre Uruguay y de tiendas de informática uruguayas; usadas, de los
        avisos de piezas sueltas de Facebook Marketplace y Mercado Libre. Las especificaciones son
        lo que decía el aviso, no las verificamos. Por cuánto se cerró no lo publica nadie.
      </p>
      <p v-else class="pc-page__method" data-testid="pc-method-note">
        Los precios de las piezas son medianas: nuevas, de las ofertas de Mercado Libre Uruguay y de
        tiendas de informática uruguayas; usadas, de los avisos de piezas sueltas de Facebook
        Marketplace y Mercado Libre, leídos el
        {{ readAt || 'día de la última corrida' }}. Las especificaciones son lo que dice el aviso,
        no las verificamos. Es un precio pedido, no una tasación: pedí ver la máquina encendida
        antes de pagar.
      </p>

      <ListingMobileBar
        v-if="safePermalink && !closed"
        :price="price.main"
        :note="verdict"
        :note-class="verdictTone ? `pc-page__bar-note--${verdictTone}` : undefined"
        :hide-while="[priceEl, actionsEl]"
      >
        <VBtn
          color="primary"
          :href="safePermalink"
          target="_blank"
          rel="nofollow noopener"
          append-icon="mdi-open-in-new"
          data-cta="pc-advert-bar"
        >
          Ver aviso
        </VBtn>
      </ListingMobileBar>
    </template>
  </VContainer>
</template>

<script setup lang="ts">
import {
  COMPUTADORAS_PATH,
  COMPUTER_OPPORTUNITIES_PATH,
  COMPUTER_BASIS_LABEL,
  COMPUTER_CONDITION_LABEL,
  COMPUTER_KIND_LABEL,
  COMPUTER_KIND_PLURAL,
  COMPUTER_SOURCE_LABEL,
  computerAvisoPath,
  computerFromPhoto,
  computerPhotoReadUrl,
  computerComparablesText,
  computerCpuFamilyLabel,
  computerFaultsLine,
  computerIdentityLine,
  computerOpportunityDetail,
  computerOpportunityLine,
  computerGpuLabel,
  computerGpuMemoryNote,
  computerPerformanceBreakdown,
  computerPerformanceText,
  computerIncludesText,
  computerKeyFacts,
  computerLongDate,
  computerPlace,
  computerPriceLine,
  computerRamLabel,
  computerRatioText,
  computerReferenceOf,
  computerSafePermalink,
  computerSameNewText,
  computerScreenLabel,
  computerSeriesYearText,
  computerStorageLabel,
  computerVerdictLabel,
  computerVerdictTone,
  type ComputerAvisoResponse,
} from '~/utils/computadoras'
import {
  computerPowerRows,
  computerServerAdvice,
  computerServerBreakdown,
  computerServerText,
} from '~/utils/computerServer'
import { computerComparablesSource } from '~/utils/computerComparables'
import { closedLinkWorks } from '~/utils/closedScope'
import { facebookGallery } from '~/utils/facebookItem'

// Un slug con forma imposible es un 404 ANTES de tocar la base. La macro sólo ve imports, nunca
// constantes del `<script setup>` (la trampa que documenta `carKeyValid`).
definePageMeta({
  validate: async route => {
    const computadoras = await import('~/utils/computadoras')
    return computadoras.computerAvisoSlugValid(String(route.params.slug ?? ''))
  },
})

const route = useRoute()
const localePath = useLocalePath()
const slug = computed(() => String(route.params.slug || ''))
const { data, error } = await useAsyncData<ComputerAvisoResponse>(
  () => `computadora-aviso-${slug.value}`,
  () => $fetch<ComputerAvisoResponse>(`/api/computadoras/aviso/${encodeURIComponent(slug.value)}`)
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

// Todo lo que cuelga del aviso sigue vivo con `computer === null` (aviso vencido): una lectura
// ansiosa adentro de setup convierte el 404 en un 500 (medido en autos el 22/9/2026).
const computer = computed(() => data.value?.computer ?? null)
/** Qué le pasó, si ya no se ofrece: entonces no hay a quién llamar ni oportunidad que mostrar. */
const closed = computed(() => computer.value?.closed ?? null)
// La tarjeta de Marketplace trae una foto recortada a 261 px: las copiadas de la ficha (960 px,
// todas) la reemplazan y viajan con el aviso, así la galería sale entera en el HTML. Uno sin leer se
// pide desde el navegador, que es lo que lo pone en la cola (docs/app/FB_FOTOS.md).
const facebook = useFacebookItem(
  () => computer.value?.url,
  () => true,
  () => data.value?.facebook
)
/** Lo que escribió el vendedor: el de un aviso de Facebook llega con sus fotos. */
const sellerText = computed(() => data.value?.description || facebook.value?.description || null)
/**
 * Sólo Facebook dice cuándo se publicó. Sin ese dato la fila repite en `publishedAt` el día en que la
 * vimos primero (classes/computadoras/catalog.ts), que no es lo mismo: ahí se dice «visto».
 */
const publishedAt = computed(() => {
  const row = computer.value
  const own = row && row.publishedAt !== row.firstSeen ? row.publishedAt : null
  return (facebook.value ?? data.value?.facebook)?.publishedAt ?? own
})
const gallery = computed(() =>
  facebookGallery(computer.value?.image ? [computer.value.image] : [], facebook.value)
)
// Otra galería (las fotos copiadas llegan después) empieza en su primera foto.
const photo = ref(0)
watch(gallery, () => {
  photo.value = 0
})
const price = computed(() =>
  computer.value
    ? computerPriceLine(computer.value)
    : { main: '', usd: null as string | null, inferred: null as string | null }
)
const verdict = computed(() => (computer.value ? computerVerdictLabel(computer.value) : null))
const verdictTone = computed(() => computerVerdictTone(computer.value?.valuation?.verdict))
const ratioText = computed(() => (computer.value ? computerRatioText(computer.value) : null))
const faults = computed(() => computerFaultsLine(computer.value?.faults ?? []))
// `?? null`: una fila escrita antes del 24/11/2026 no trae la oportunidad.
const deal = computed(() =>
  closed.value ? null : computerOpportunityLine(computer.value?.opportunity ?? null)
)
/** Los avisos con los que se midió: los que nombra la oportunidad o el veredicto. */
const comparablesSource = computed(() =>
  computer.value && !closed.value ? computerComparablesSource(computer.value) : null
)
const dealDetail = computed(() =>
  computer.value ? computerOpportunityDetail(computer.value) : null
)
const place = computed(() => (computer.value ? computerPlace(computer.value) : ''))
const keyFacts = computed(() => (computer.value ? computerKeyFacts(computer.value) : []))
const publishedText = usePublishedText(() => publishedAt.value)
/** Los datos del aviso (no de la máquina): cuándo salió, cuándo lo leímos, dónde está y de dónde sale. */
const advertFacts = computed(() => {
  const item = computer.value
  if (!item) return []
  return [
    publishedText.value
      ? { label: 'Publicado', value: publishedText.value }
      : { label: 'Visto por primera vez', value: computerLongDate(item.firstSeen) || '—' },
    { label: 'Última lectura', value: computerLongDate(item.lastSeen) || '—' },
    ...(place.value ? [{ label: 'Ubicación', value: place.value }] : []),
    { label: 'Fuente', value: COMPUTER_SOURCE_LABEL[item.source] },
  ]
})
// Lo que la barra del teléfono repite: mientras se ve arriba, la barra se esconde.
const priceEl = ref<HTMLElement | null>(null)
const actionsEl = ref<HTMLElement | null>(null)
const comparablesText = computed(() => computerComparablesText(computer.value?.comparables))
const sameNewText = computed(() => computerSameNewText(computer.value?.valuation))
const readAt = computed(() => computerLongDate(data.value?.generatedAt || null))
/** El enlace al aviso original, sólo si es de una fuente conocida (Marketplace o ML Uruguay). */
const safePermalink = computed(() =>
  closed.value && !closedLinkWorks(closed.value) ? '' : computerSafePermalink(computer.value?.url)
)

const kindLine = computed(() => {
  const item = computer.value
  if (!item) return ''
  return [
    COMPUTER_KIND_LABEL[item.kind] ?? item.kind,
    item.brand,
    item.condition ? COMPUTER_CONDITION_LABEL[item.condition] : null,
  ]
    .filter(Boolean)
    .join(' · ')
})

/** Qué quiere decir el veredicto, sin decir que convenga: eso depende de lo que el aviso no dice. */
const verdictNote = computed(() => {
  const item = computer.value
  if (closed.value) return ''
  const tone = item?.valuation?.verdict
  if (tone === 'muy-por-debajo' || tone === 'por-debajo')
    return 'Un precio bajo puede ser una buena compra o una máquina con algo que el aviso no cuenta: pedí verla encendida.'
  if (tone === 'por-encima')
    return item?.kind === 'desktop'
      ? 'Pagar más que las piezas puede tener sentido si viene armada, probada o con garantía; si no, armarla sale menos.'
      : 'Pedir más puede tener sentido si está en mejor estado o trae garantía: preguntalo antes de ofertar.'
  return ''
})
/** Si el veredicto ya se midió contra las iguales, el párrafo de comparables repetiría la cifra. */
const comparablesIsReference = computed(() =>
  computer.value
    ? computerReferenceOf(computer.value, computer.value.valuation?.reference) === 'comparables' &&
      !!ratioText.value
    : false
)

const powerHeaders = [
  { key: 'state', title: 'Estado' },
  { key: 'watts', title: 'Consumo', align: 'end' as const },
  { key: 'daily', title: 'Por día', align: 'end' as const },
  { key: 'monthly', title: 'Por mes', align: 'end' as const },
]
const powerRows = computed(() => (computer.value ? computerPowerRows(computer.value) : []))
const serverText = computed(() => (computer.value ? computerServerText(computer.value) : null))
const serverBreakdown = computed(() =>
  computer.value ? computerServerBreakdown(computer.value) : null
)
const serverAdvice = computed(() => (computer.value ? computerServerAdvice(computer.value) : null))

/**
 * La tabla de lo que dice el aviso. Cada dato del procesador y de la placa dice de dónde salió
 * (`basis`); lo derivado (socket, tipo de RAM, año de la serie) se dice como derivado. Un dato que
 * el aviso no trae no aparece: «no informado» en cada fila sería ruido.
 */
const specRows = computed(() => {
  const item = computer.value
  if (!item) return []
  const rows: Array<{ label: string; value: string; detail?: string }> = []
  if (item.cpu) {
    const derived = [
      item.cpu.model ? null : `${computerCpuFamilyLabel(item.cpu.family)} sin modelo exacto`,
      item.cpu.generation ? `${item.cpu.generation}.ª generación` : null,
      item.cpu.socket ? `socket ${item.cpu.socket}` : null,
      item.cpu.ramType ? `usa ${item.cpu.ramType.toUpperCase()}` : null,
      item.cpu.mobile ? 'procesador de notebook' : null,
      computerSeriesYearText(item.cpu.year),
    ].filter(Boolean)
    rows.push({
      label: 'Procesador',
      value: item.cpu.label,
      detail: [COMPUTER_BASIS_LABEL[item.cpu.basis], ...derived].filter(Boolean).join(' · '),
    })
  }
  const gpu = computerGpuLabel(item)
  if (gpu && item.gpu) {
    rows.push({
      label: 'Placa de video',
      value: gpu,
      detail: [
        COMPUTER_BASIS_LABEL[item.gpu.basis],
        computerGpuMemoryNote(item.gpu),
        computerSeriesYearText(item.gpu.year),
      ]
        .filter(Boolean)
        .join(' · '),
    })
  }
  // Memoria, disco, pantalla, mother y fuente sólo dicen de dónde salieron cuando NO es del texto.
  const fromPhoto = (field: Parameters<typeof computerFromPhoto>[1]) =>
    computerFromPhoto(item, field) ? COMPUTER_BASIS_LABEL.photo : undefined
  const ram = computerRamLabel(item)
  if (ram) rows.push({ label: 'Memoria RAM', value: ram, detail: fromPhoto('ram') })
  const storage = computerStorageLabel(item.storage)
  if (storage) rows.push({ label: 'Almacenamiento', value: storage, detail: fromPhoto('storage') })
  const screen = computerScreenLabel(item.screenInches)
  if (screen)
    rows.push({
      label: 'Pantalla',
      value: screen.replace('Pantalla de ', ''),
      detail: fromPhoto('screen'),
    })
  if (item.chipset)
    rows.push({
      label: 'Mother (chipset)',
      value: item.chipset.toUpperCase(),
      detail: fromPhoto('chipset'),
    })
  if (item.psuWatts)
    rows.push({ label: 'Fuente', value: `${item.psuWatts} W`, detail: fromPhoto('psu') })
  const includes = computerIncludesText(item.includes)
  if (includes) rows.push({ label: 'Qué trae', value: includes })
  if (item.condition)
    rows.push({ label: 'Estado declarado', value: COMPUTER_CONDITION_LABEL[item.condition] })
  const performance = computerPerformanceText(item)
  if (performance)
    rows.push({
      label: 'Rendimiento estimado',
      value: performance,
      detail: [
        computerPerformanceBreakdown(item),
        'Índice propio según las piezas que declara el aviso: ordena la lista, no es un benchmark',
      ]
        .filter(Boolean)
        .join('. '),
    })
  // La línea y el modelo van primero: es lo que se busca («una ThinkPad T490»).
  const identity = computerIdentityLine(item)
  if (identity)
    rows.unshift({ label: 'Línea y modelo', value: identity, detail: 'Según el título' })
  return rows
})

/** La foto donde se leyó lo que el texto no dice (sólo una copia del bucket del sitio). */
const photoReadUrl = computed(() => (computer.value ? computerPhotoReadUrl(computer.value) : null))

const similarTitle = computed(() => {
  const item = computer.value
  if (!item) return ''
  const kind = COMPUTER_KIND_PLURAL[item.kind] ?? item.kind
  return item.cpuFamily
    ? `Otras ${kind} con ${computerCpuFamilyLabel(item.cpuFamily)}`
    : `Otras ${kind} publicadas`
})

const breadcrumbs = computed(() => [
  { title: 'Inicio', to: localePath('/') },
  { title: 'Computadoras usadas', to: localePath(COMPUTADORAS_PATH) },
  { title: computer.value ? (COMPUTER_KIND_LABEL[computer.value.kind] ?? 'Aviso') : 'Aviso' },
])

const canonical = computed(() => `https://cambio-uruguay.com${computerAvisoPath(slug.value)}`)
const title = computed(() =>
  computer.value ? computer.value.title.slice(0, 55).trim() : 'Aviso de computadora usada'
)
const description = computed(() =>
  computer.value
    ? `${computer.value.title.slice(0, 80)}: ${price.value.main}. Lo que dice el aviso y cuánto salen hoy sus piezas en Uruguay.`
    : 'Aviso de computadora usada en Uruguay.'
)
useSeoMeta({
  title: () => `${title.value} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonical,
  // Un aviso vence en días: la página ayuda a decidir, no pertenece al índice.
  robots: 'noindex, follow',
})
// Una tarjeta estática para todos los avisos, como autos y motos: dibujar una por aviso y por idioma
// es el costo a evitar en páginas noindex que vencen en días.
defineOgImage({ url: '/img/og.png', width: 1536, height: 1024 })
useHead(() => ({
  link: [{ rel: 'canonical', href: canonical.value }],
  script: computer.value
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
                    name: 'Computadoras usadas',
                    item: `https://cambio-uruguay.com${COMPUTADORAS_PATH}`,
                  },
                  {
                    '@type': 'ListItem',
                    position: 3,
                    name: computer.value.title,
                    item: canonical.value,
                  },
                ],
              },
            ],
          }),
        },
      ]
    : [],
}))
</script>

<style scoped>
/* El ritmo de la ficha de autos: 24 px entre grupos de la cabecera, 12 px dentro de cada uno. */
.pc-page__hero,
.pc-page__summary {
  display: grid;
  gap: 24px;
  align-content: start;
  min-width: 0;
}
.pc-page__media {
  min-width: 0;
}
.pc-page__heading {
  display: grid;
  gap: 12px;
}
.pc-page__price {
  display: grid;
  gap: 4px;
}
.pc-page__price-note {
  margin: 0;
  font-size: var(--cu-font-list);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.pc-page__verdict {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin-top: 8px;
}
.pc-page__verdict-text {
  margin: 0;
  font-size: var(--cu-font-secondary);
  line-height: 1.5;
}
.pc-page__notices {
  display: grid;
  gap: 8px;
}
.pc-page__detail {
  min-width: 0;
}
.pc-page__specs {
  margin-top: var(--cu-section-gap);
}
.pc-page__position {
  scroll-margin-top: calc(var(--cu-header-offset, 64px) + 16px);
}
.pc-page__section {
  margin-top: var(--cu-section-gap);
}
.pc-page__method {
  margin: var(--cu-section-gap) 0 0;
  font-size: var(--cu-font-secondary);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.pc-page :deep(.pc-page__bar-note--below) {
  color: var(--cu-success-ink);
}
.pc-page :deep(.pc-page__bar-note--above) {
  color: var(--cu-warning-ink);
}
.pc-specs__table th,
.pc-specs__table td {
  padding-block: 12px;
  vertical-align: top;
}
.pc-specs__table th {
  width: 34%;
  font-weight: 600;
}
.pc-specs__detail {
  display: block;
  font-size: 0.75rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.pc-grid {
  --listing-min: 230px;
}
@media (min-width: 960px) {
  .pc-page__hero {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    grid-template-rows: auto 1fr;
    column-gap: 40px;
  }
  .pc-page__summary {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
  /* En esta columna los dos botones no entran en un renglón: apilados, con el mismo ancho. */
  .pc-page__summary .cu-actions > .v-btn {
    flex: 1 1 auto;
  }
}
</style>
