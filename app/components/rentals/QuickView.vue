<!--
  La vista rápida de un alquiler, sin salir de la lista (cáscara: components/directory/QuickView.vue).
  Devuelve a la vista lo que salió de la tarjeta en el #616: cómo está el barrio frente a los demás
  y cuánto pide cada portal, con el enlace a cada aviso y «Informar posible alquiler».

  - Todo lo que se lee ya vino con la lista y se pinta al instante (utils/rentalQuickView.ts).
  - Lo único que se pide son las fotos que la lista no mandó: UN pedido a
    /api/rentals/propiedad/<key>, el mismo y con el mismo caché que el carrusel de la tarjeta
    (composables/usePropertyGalleries.ts), cancelado al pasar de aviso.
  - La comparación del barrio es la de la ficha (RentalsZoneBars: un pedido por página, compartido).
  - El teléfono del anunciante, si lo tenemos, se revela con un clic acá mismo
    (components/property/PhoneReveal.vue: una pregunta a /exists por aviso, el número recién al
    tocar el botón). El contacto público del portal, servicios cercanos, luz y agua, descripción y
    mediana del barrio quedan en la ficha: «Ver ficha completa» está siempre a la vista, en el pie.

  Se carga recién la primera vez que alguien la abre (LazyRentalsQuickView). Nada de lo que importa
  puede ser de uso exclusivo de la página: ver la nota de components/rentals/OfferList.vue.
-->
<template>
  <DirectoryQuickView
    v-if="property && model"
    :open="index !== null"
    :title="model.title"
    :subtitle="subtitle"
    :pictures="pictures"
    :credits="credits"
    :picture-total="pictureTotal"
    :start-photo="photo"
    :downloadable="false"
    no-photo-icon="mdi-home-outline"
    :no-photo-label="t('noPhoto')"
    :price="model.price"
    :price-label="model.priceLabel"
    :price-note="model.priceNote"
    :compare="model.compare?.text"
    :compare-icon="model.compare?.icon ?? undefined"
    :notices="model.notices"
    :facts="model.facts"
    :detail-to="rentalPropertyPath(property.key)"
    :external-href="model.external?.href"
    :external-label="model.external?.label"
    external-rel="noopener noreferrer nofollow"
    external-icon="always"
    review="alquileres"
    :text-of="textOf"
    :saved="favorite"
    :saved-count="savedCount"
    :last-action="lastAction"
    :ended="ended"
    :position="offset + shownIndex + 1"
    :total="total"
    :has-prev="shownIndex > 0"
    :has-next="shownIndex < properties.length - 1"
    @update:open="open => !open && emit('update:index', null)"
    @prev="move(-1)"
    @next="move(1)"
    @detail="emit('detail', property.key)"
    @closed="emit('closed', property.key)"
    @save="emit('save', $event)"
    @hide="emit('hide')"
    @undo="emit('undo')"
    @show-saved="emit('show-saved')"
  >
    <template v-if="galleryFailed" #media-note>
      <span role="alert">{{ t('quickPhotosError') }}</span>
      <VBtn
        variant="outlined"
        size="small"
        class="rental-quick__retry"
        data-testid="rental-quick-retry"
        @click="loadGallery(property)"
        >{{ t('retry') }}</VBtn
      >
    </template>

    <!-- El barrio frente a los demás: lo que ningún portal dice, arriba de los datos que la
         tarjeta ya mostró. A 390 px quedaba debajo del primer pantallazo. Mientras llega, su lugar. -->
    <template #lead>
      <div class="rental-quick__zone" data-testid="rental-quick-zone">
        <LoadingState
          v-if="zoneState === 'loading'"
          variant="skeleton"
          type="list-item-two-line"
          :label="t('quickZoneLoading')"
        />
        <p v-else-if="zoneState !== 'ready'" class="rental-quick__soft">
          {{ t(zoneState === 'error' ? 'quickZoneError' : 'quickNoZone') }}
        </p>
        <RentalsZoneBars v-else :place="place" />
      </div>
    </template>

    <template #contact>
      <PropertyPhoneReveal
        v-if="!property.closed"
        probe
        operation="rent"
        :property-key="property.key"
        :title="model.title"
        :publishers="property.offers"
        heading-tag="h3"
      />
    </template>

    <DirectoryAdvertFacts
      :facts="rentalAdvertFacts(adverts)"
      :terms="rentalAdvertTerms(adverts)"
      :closed="!!property.closed"
    />

    <section
      v-if="!property.closed || model.external"
      class="rental-quick__offers"
      :aria-labelledby="offersId"
    >
      <h3 :id="offersId" class="rental-quick__heading">{{ t('quickOffers') }}</h3>
      <RentalsOfferList :offers="property.offers" :matching="offer" :usd-uyu="usdUyu" />
      <RentalsAvailabilityReport
        v-if="!property.closed"
        :offers="property.offers"
        :summary="property.availability"
        :preferred="offer"
        :title="property.title"
      />
    </section>
    <DirectoryInterest
      v-if="index !== null && !property.closed"
      directory="alquileres"
      :item="property.key"
      :links="property.offers.map(item => item.url)"
      heading-tag="h3"
    />
  </DirectoryQuickView>
</template>

<script setup lang="ts">
import { rentalAdvertFacts, rentalAdvertTerms } from '~/utils/advertFacts'
import { withFacebookPhotos } from '~/utils/facebookItem'
import type { PropertyGallerySource } from '~/utils/photoViewer'
import { rentalMessages } from '~/utils/rentalMessages'
import { rentalCardPhotoRefs, rentalPropertyPath } from '~/utils/rentalPresentation'
import { rentalSavedSafeUrl } from '~/utils/rentalSaved'
import {
  rentalQuickView,
  rentalQuickViewNeedsGallery,
  rentalQuickViewOffer,
} from '~/utils/rentalQuickView'
import { rentalZoneScoreId } from '~/utils/rentalZoneServices'
import { RENTAL_SOURCE_LABEL, type RentalListItem } from '~/utils/rentals'

type RentalGallerySource = Extract<PropertyGallerySource, { kind: 'rental' }>

const props = withDefaults(
  defineProps<{
    /** La lista que se está viendo: anterior y siguiente pasan por ella. */
    properties: readonly RentalListItem[]
    /** El aviso abierto, como índice en `properties`; null cerrado. */
    index: number | null
    /** La foto de la tarjeta que se tocó: el aviso abre en ella. */
    photo?: number
    /** Cuántos avisos hay antes del primero de `properties` (páginas anteriores). */
    offset: number
    total: number | null
    usdUyu: number
    /** El instante del render de la lista: la antigüedad se mide igual que en la tarjeta. */
    now: Date
    isFavorite: (key: string) => boolean
    /** De dónde pedir las fotos que la lista no mandó (los filtros viajan con el pedido). */
    gallerySource: (property: RentalListItem) => RentalGallerySource
    /** La distancia al punto de referencia, ya escrita; vacío sin punto. */
    distance?: (property: RentalListItem) => string
    /** Modo repaso (docs/app/MODO_REPASO.md): cuántos guardó y el estado del repaso, de la página. */
    savedCount?: number
    lastAction?: 'hide' | 'save' | null
    ended?: boolean
  }>(),
  { photo: 0, distance: undefined, savedCount: 0, lastAction: null, ended: false }
)
const emit = defineEmits<{
  'update:index': [value: number | null]
  /** Guardar o quitar de guardados (modo repaso; `advance` desde la vista de cartas). */
  save: [advance: boolean]
  hide: []
  undo: []
  'show-saved': []
  /** «Ver ficha completa»: la página recuerda la búsqueda y el aviso antes de navegar. */
  detail: [key: string]
  /** Cerrada: la página deja a la vista, y con el foco, la tarjeta del último aviso mirado. */
  closed: [key: string]
}>()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalMessages })
const offersId = useId()

// El último aviso abierto queda dibujado, y en su lugar de la lista, mientras el diálogo se cierra.
const shown = shallowRef<RentalListItem | null>(null)
const shownIndex = ref(0)
watch(
  () => (props.index === null ? null : props.properties[props.index]),
  next => {
    if (!next || props.index === null) return
    shown.value = next
    shownIndex.value = props.index
  },
  { immediate: true }
)
const property = computed(() => shown.value)
const adverts = computed(() => (property.value?.offers ?? []).map(({ advert }) => advert))

function move(step: number) {
  if (props.index === null) return
  const next = props.index + step
  if (next >= 0 && next < props.properties.length) emit('update:index', next)
}

const model = computed(() =>
  property.value
    ? rentalQuickView(property.value, {
        usdUyu: props.usdUyu,
        locale: locale.value,
        now: props.now,
        t: (name, values) => t(name, values ?? {}),
      })
    : null
)
const offer = computed(() => (property.value ? rentalQuickViewOffer(property.value) : undefined))
/** El texto del aviso que se está mostrando; de uno que ya no se ofrece queda en su ficha. */
const textOf = computed(() =>
  property.value && offer.value && !property.value.closed
    ? { feed: 'alquileres', id: property.value.key, offer: offer.value.listingId }
    : null
)
const favorite = computed(() => !!property.value && props.isFavorite(property.value.key))
const subtitle = computed(() =>
  [model.value?.place, property.value && props.distance?.(property.value)]
    .filter(Boolean)
    .join(' · ')
)

// --- Fotos: las de la tarjeta al instante; el resto, un pedido compartido con el carrusel.
const { cached, loadRentalDetail, real } = usePropertyGalleries()
/** Avisos cuya galería ya se pidió, y los que no contestaron. */
const loaded = reactive(new Set<string>())
const failed = reactive(new Set<string>())

// El pedido es compartido con el carrusel de la tarjeta y queda en caché: no se cancela al pasar
// de aviso (cancelarlo se lo cortaba también al carrusel, y volver enseguida mostraba un error
// que no era). Lo que llega tarde sirve cuando se vuelve a ese aviso.
async function loadGallery(item: RentalListItem) {
  failed.delete(item.key)
  if (loaded.has(item.key) || !rentalQuickViewNeedsGallery(item)) return
  try {
    await loadRentalDetail(props.gallerySource(item))
    loaded.add(item.key)
  } catch {
    // Sin la galería quedan las fotos de la lista: la vista rápida sigue sirviendo.
    failed.add(item.key)
  }
}
// Va después de declarar lo que usa: con `immediate` corre ya durante el setup.
watch(
  () => (props.index === null ? null : props.properties[props.index]),
  next => {
    if (next) void loadGallery(next)
  },
  { immediate: true }
)

// Las fotos copiadas de cada aviso de Facebook (960 px, todas) en lugar de su recorte de 261 px
// (docs/app/FB_FOTOS.md); pedirlas pone el aviso en la cola del job.
const offerUrls = computed(() => {
  const item = property.value
  const offers = item?.matchingOffer ? [item.matchingOffer, ...item.offers] : (item?.offers ?? [])
  return offers.flatMap(offer => rentalSavedSafeUrl(offer.url) ?? [])
})
const facebook = useFacebookItems(
  () => offerUrls.value,
  () => props.index !== null
)
const photos = computed(() => {
  const item = property.value
  if (!item) return []
  const preview = rentalCardPhotoRefs(item)
  const gallery = cached(props.gallerySource(item))
  // El mismo orden que el carrusel de la tarjeta: la galería completa sólo agrega fotos al final.
  return withFacebookPhotos(
    real(gallery && gallery.length >= preview.length ? gallery : preview),
    offerUrls.value,
    facebook,
    (url, sourceUrl) => ({ url, sourceUrl, sourceName: RENTAL_SOURCE_LABEL.facebook })
  )
})
const pictures = computed(() => photos.value.map(photo => photo.url))
const credits = computed(() =>
  photos.value.map(photo => t('quickPhotoCredit', { source: photo.sourceName }))
)
const galleryFailed = computed(() => !!property.value && failed.has(property.value.key))
/** Mientras la galería viaja, el contador y la tira ya cuentan las fotos que faltan. */
const pictureTotal = computed(() => {
  const item = property.value
  if (!item || loaded.has(item.key) || failed.has(item.key)) return null
  return rentalQuickViewNeedsGallery(item) ? (item.photoCount ?? null) : null
})

// --- El barrio: el mismo pedido, una vez por página, que usa RentalsZoneBars.
const { scores, status } = useRentalZoneScores()
const place = computed(() => ({
  zone: property.value?.officialZone?.zone,
  department: property.value?.department,
  neighborhood: property.value?.neighborhood,
}))
const zoneState = computed(() => {
  if (status.value === 'error') return 'error'
  if (status.value !== 'ready') return 'loading'
  return rentalZoneScoreId(scores.value, place.value) ? 'ready' : 'none'
})
</script>

<style scoped>
/* Los bloques se separan con aire, sin caja propia: el diálogo ya es la caja. */
/* El barrio va antes de los datos, al paso del resto del cuerpo; los avisos, un escalón aparte. */
.rental-quick__offers {
  margin-top: 12px;
}
.rental-quick__heading {
  margin: 0;
  /* Rol Title de DESIGN.md a la medida de un bloque dentro del diálogo. */
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.4;
}
.rental-quick__soft {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* En la columna oscura de la galería: 44 px para el dedo. */
.rental-quick__retry {
  min-height: 44px;
  /* La columna es oscura en los dos temas: la tinta no puede salir del tema. */
  color: #fff;
}
</style>
