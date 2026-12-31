<template>
  <!--
    Vista rápida de un aviso: galería y lo esencial sin salir de la lista, con flechas para pasar
    al aviso anterior o siguiente de la MISMA lista. Comp aprobado el 2026-12-02
    (https://claude.ai/code/artifact/970d0f1d-a629-45f0-88fd-eb71475cd8fd). Es sólo presentación:
    cada directorio le pasa sus datos ya armados (ver components/cars/QuickView.vue).

    Celular: VDialog a pantalla completa con los dos pasos que siguen fijos abajo. Escritorio: un
    diálogo de 960 px, galería a la izquierda. La galería es un VWindow (registrado en el plugin,
    se desliza con el dedo) y no un VCarousel, que sumaría su peso a todas las páginas.

    Atrás (el botón o el gesto del celular) la cierra en vez de salir de la lista
    (composables/useOverlayHistory.ts), y al cerrarse el foco vuelve a quien la abrió.

    Con `review` es además el modo repaso (docs/app/MODO_REPASO.md, comp
    https://claude.ai/artifact/WJVqjNucp92BPHRjWFHDtz): Ocultar y Guardar fijos abajo, y quien lo
    prefiere puede ver los avisos de a una carta (components/directory/SwipeDeck.vue), donde
    deslizar sí pasa de aviso.

    Rediseño del 7/12/2026 para quien no se lleva bien con los gestos
    (https://claude.ai/artifact/BqhFqohKDFN8fbN7zBEmWD): en el celular «Volver a la lista» con su
    palabra, Anterior y Siguiente abajo con la suya, flechas de 48 px y «Foto 1 de 3» sobre la foto,
    «Ampliar» con texto, y los avisos de Facebook con todas sus fotos y lo que dice el vendedor.

    9/12/2026: tocar una tarjeta abre siempre esta vista (la ficha se abre desde acá), así que en
    escritorio es más grande (hasta 1280 × 880 px, la foto más ancha que el texto) y tiene
    «Pantalla completa» (tecla F): toda la pantalla, Anterior y Siguiente con su palabra, y la
    elección se recuerda para los demás avisos y directorios.

    22/12/2026, en el celular nada se mueve al abrir y el precio se ve sin bajar: se abre de una
    vez (sin velo ni fundido sobre la lista), la foto deja lugar para el título y el precio
    (`--gallery-height`), y lo que llega después (los avisos sobre el aviso, el resto de las fotos)
    no corre lo que ya se estaba leyendo.

    24/12/2026, lo mismo en escritorio: el popup medía lo que su contenido, y cuando un aviso de
    Facebook traía sus fotos crecía, se volvía a centrar y movía los botones. Ahora su alto y su
    ancho son fijos y la tira de miniaturas tiene su lugar desde el principio. El ancho va en `vw`,
    que cuenta la barra de desplazamiento de la página: en % crecía 15 px cuando esa barra se va,
    un instante después de abrir.

    `persistent` va con el `scrim` apagado: sin velo, para Vuetify todo toque fuera de su caja la
    cierra, también uno dentro de un popup abierto encima que no es hijo suyo. Tocar cualquier parte
    de «Avisarme si se vende» cerraba también la ficha (23/12/2026). Escape la sigue cerrando.
  -->
  <VDialog
    :model-value="open"
    :fullscreen="compact || expanded"
    :width="compact || expanded ? undefined : 'calc(100vw - 48px)'"
    :max-width="compact || expanded ? undefined : deckMode ? 520 : 1280"
    :scrim="!compact"
    :persistent="compact"
    :no-click-animation="compact"
    :transition="false"
    class="quick-view-dialog"
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="quick-view"
    @keydown.esc="onEscape"
    @update:model-value="syncOpen"
  >
    <div
      class="quick-view"
      :class="{
        'quick-view--compact': compact,
        'quick-view--expanded': expanded,
        'quick-view--deck': deckMode && !ended,
        'quick-view--ended': ended,
      }"
      @keydown.left="onArrow($event, 'prev')"
      @keydown.right="onArrow($event, 'next')"
      @keydown="onReviewKey"
    >
      <header class="quick-view__bar cu-dialog-tone">
        <!-- En el celular, salir dice a dónde se vuelve: una X sola no se entendía. -->
        <VBtn
          v-if="compact"
          variant="text"
          prepend-icon="mdi-chevron-left"
          class="quick-view__back"
          data-testid="quick-view-close"
          @click="emit('update:open', false)"
          >{{ t('backToList') }}</VBtn
        >
        <span class="quick-view__position" aria-live="polite">
          {{ positionLabel }}
        </span>
        <!-- Al pasar de aviso se anuncia también cuál es, no sólo su número. -->
        <span class="d-sr-only" aria-live="polite">{{ title }}</span>
        <!-- Lo que no hace falta para mirar un aviso (los guardados, ver de a una carta) va en un
             menú: en la barra eran dos íconos sin palabra junto a las flechas. El punto dice que hay
             guardados. -->
        <VMenu v-if="review" location="bottom end">
          <template #activator="{ props: menu }">
            <VBtn
              v-bind="menu"
              class="quick-view__more"
              variant="text"
              icon
              :aria-label="t('more')"
              :title="t('more')"
              data-testid="quick-view-more"
            >
              <VBadge :model-value="savedCount > 0" dot color="primary">
                <VIcon icon="mdi-dots-vertical" />
              </VBadge>
            </VBtn>
          </template>
          <VList density="comfortable">
            <VListItem
              prepend-icon="mdi-heart-outline"
              :title="t('savedList', { n: savedCount })"
              data-testid="quick-view-saved"
              @click="emit('show-saved')"
            />
            <VListItem
              :prepend-icon="deckMode ? 'mdi-text-box-outline' : 'mdi-cards-outline'"
              :title="t(deckMode ? 'showDetail' : 'showCards')"
              data-testid="quick-view-layout"
              @click="toggleLayout"
            />
          </VList>
        </VMenu>
        <!-- A pantalla completa se recorren los avisos uno tras otro: Anterior y Siguiente dicen su
             palabra, como en el celular. -->
        <template v-if="expanded">
          <VBtn
            ref="prevBtn"
            variant="tonal"
            prepend-icon="mdi-chevron-left"
            class="quick-view__step"
            :disabled="!hasPrev"
            :aria-label="t(nounKey('prev'))"
            data-testid="quick-view-prev"
            @click="emit('prev')"
            >{{ t('prevShort') }}</VBtn
          >
          <VBtn
            ref="nextBtn"
            variant="tonal"
            append-icon="mdi-chevron-right"
            class="quick-view__step"
            :disabled="!hasNext"
            :aria-label="t(nounKey('next'))"
            data-testid="quick-view-next"
            @click="emit('next')"
            >{{ t('nextShort') }}</VBtn
          >
        </template>
        <template v-else-if="!navInFooter">
          <VBtn
            ref="prevBtn"
            icon="mdi-chevron-left"
            variant="text"
            :disabled="!hasPrev"
            :aria-label="t(nounKey('prev'))"
            data-testid="quick-view-prev"
            @click="emit('prev')"
          />
          <VBtn
            ref="nextBtn"
            icon="mdi-chevron-right"
            variant="text"
            :disabled="!hasNext"
            :aria-label="t(nounKey('next'))"
            data-testid="quick-view-next"
            @click="emit('next')"
          />
        </template>
        <!-- Escritorio: la vista a toda la pantalla, con su palabra (tecla F). En el celular ya lo
             es; en las cartas, la carta es el formato. -->
        <VBtn
          v-if="canExpand"
          variant="text"
          :prepend-icon="expanded ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'"
          class="quick-view__expand"
          :title="t(expanded ? 'expandExitKey' : 'expandKey')"
          data-testid="quick-view-expand"
          @click="toggleExpanded"
          >{{ t(expanded ? 'expandExit' : 'expand') }}</VBtn
        >
        <VBtn
          v-if="!compact"
          icon="mdi-close"
          variant="text"
          :aria-label="t('close')"
          data-testid="quick-view-close"
          @click="emit('update:open', false)"
        />
      </header>

      <!-- Lo que se acaba de ocultar, con su deshacer, en la vista misma: un aviso flotante tapaba
           los botones del pie (Ocultar y Guardar se tocan uno tras otro) o el encabezado. Las cartas
           ya tienen su botón de deshacer. -->
      <p
        v-if="lastAction === 'hide' && !deckMode"
        class="quick-view__hint"
        role="status"
        data-testid="quick-view-undo-notice"
      >
        <VIcon icon="mdi-eye-off-outline" size="20" aria-hidden="true" />
        <span class="quick-view__hint-text">{{ t('hiddenNotice') }}</span>
        <VBtn
          variant="text"
          size="small"
          color="link"
          data-testid="quick-view-undo"
          @click="emit('undo')"
          >{{ t('undo') }}</VBtn
        >
      </p>
      <!-- La ayuda del gesto, una sola vez por navegador: lo que el gesto hace en esta vista. -->
      <p v-else-if="showHint" class="quick-view__hint" role="note" data-testid="quick-view-hint">
        <VIcon
          :icon="deckMode ? 'mdi-gesture-swipe' : 'mdi-information-outline'"
          size="20"
          aria-hidden="true"
        />
        <span class="quick-view__hint-text">{{ hintText }}</span>
        <VBtn
          v-if="!deckMode && compact"
          variant="text"
          size="small"
          color="link"
          data-testid="quick-view-hint-cards"
          @click="toggleLayout"
          >{{ t('tryCards') }}</VBtn
        >
        <VBtn
          icon="mdi-close"
          variant="text"
          size="32"
          :aria-label="t('hintClose')"
          @click="dismissHint"
        />
      </p>

      <!-- El final de lo cargado: qué se juntó y cómo seguir. -->
      <div v-if="ended" class="quick-view__end" data-testid="quick-view-end">
        <VIcon icon="mdi-check-circle-outline" size="48" color="primary" aria-hidden="true" />
        <p class="quick-view__end-title">{{ t('endTitle') }}</p>
        <p class="quick-view__end-text">
          {{ savedCount ? t('endSaved', { n: savedCount }) : t('endNone') }}
        </p>
        <div class="quick-view__end-actions">
          <VBtn
            v-if="savedCount"
            color="primary"
            prepend-icon="mdi-heart"
            data-testid="quick-view-end-saved"
            @click="emit('show-saved')"
            >{{ t('savedList', { n: savedCount }) }}</VBtn
          >
          <VBtn variant="outlined" @click="emit('update:open', false)">{{ t('backToList') }}</VBtn>
        </div>
      </div>

      <DirectorySwipeDeck
        v-else-if="deckMode"
        class="quick-view__deck"
        :card-key="listingId"
        :title="title"
        :subtitle="subtitle"
        :price="price"
        :price-label="priceLabel"
        :pictures="gallery"
        :credits="galleryCredits"
        :facts="shownFacts"
        :saved="saved"
        :can-undo="lastAction !== null"
        :compact="compact"
        :no-photo-icon="noPhotoIcon"
        @save="onDeckDecision('save')"
        @hide="onDeckDecision('hide')"
        @undo="emit('undo')"
        @details="toggleLayout"
      />

      <div v-else ref="scrollEl" class="quick-view__scroll">
        <div class="quick-view__media">
          <!-- Una nueva por aviso: al cambiarle las fotos, VWindow conservaba la selección
               anterior y un aviso abría en su sexta foto. -->
          <DirectoryGallery
            ref="galleryEl"
            :key="listingId"
            v-model:index="photo"
            v-model:viewer="viewerOpen"
            class="quick-view__gallery"
            :pictures="gallery"
            :credits="galleryCredits"
            :picture-total="pictureTotal"
            :title="title"
            :download-name="downloadName || slugifyText(title)"
            :downloadable="downloadable"
            :thumbs="!compact"
            reserve-strip
            :no-photo-icon="noPhotoIcon"
            :no-photo-label="noPhotoLabel"
          />
          <div v-if="$slots['media-note']" class="quick-view__media-note">
            <slot name="media-note" />
          </div>
          <VProgressLinear
            v-if="loading"
            indeterminate
            color="primary"
            height="2"
            class="quick-view__loading"
            :aria-label="t('loading')"
          />
        </div>

        <div class="quick-view__body">
          <div class="quick-view__heading">
            <h2 :id="titleId" class="cu-block-title quick-view__title">{{ title }}</h2>
            <p v-if="subtitle" class="quick-view__subtitle">{{ subtitle }}</p>
          </div>
          <p class="quick-view__price" data-testid="quick-view-price">
            {{ price }}
            <span v-if="priceLabel" class="quick-view__price-label">{{ priceLabel }}</span>
            <small v-if="priceNote">{{ priceNote }}</small>
          </p>
          <!-- Pegados al precio y debajo: varios se leen de la ficha y llegan después, y arriba
               empujaban el precio fuera de la pantalla del teléfono. -->
          <VAlert
            v-for="notice in shownNotices"
            :key="notice.text"
            :type="notice.type"
            variant="outlined"
            density="compact"
          >
            {{ notice.text }}
          </VAlert>
          <VAlert
            v-if="compare"
            type="success"
            :icon="compareIcon"
            density="compact"
            class="quick-view__compare"
          >
            {{ compare }}
            <!-- Los avisos de los que sale esa mediana, sin salir de la vista. -->
            <div v-if="comparables"><DirectoryComparablesButton :source="comparables" /></div>
          </VAlert>
          <!-- Bajo el precio, que es lo que se sigue, y no en el pie: el pie del celular es una barra
               de cuatro botones iguales y un quinto la rompía. Sólo en un aviso de Facebook que
               sigue a la venta (docs/app/RENTAL_ALERTS.md, «Avisarme si se vende»). -->
          <DirectoryWatchSaleButton
            :item="facebookId"
            :feed="watchFeed"
            :title="title"
            :price="cardPrice"
            :picture="gallery[0]"
            :unavailable="facebook?.status === 'gone'"
            :saved="saved"
            @save="emit('save', false)"
          />
          <!-- Lo que este directorio tiene para decir antes de la ficha de datos (en alquileres,
               el barrio frente a los demás: lo que ningún portal dice va arriba de lo que todos dicen). -->
          <slot name="lead" />
          <FactsGrid :facts="shownFacts" />
          <!-- Lo que escribió el vendedor en Facebook (la tarjeta no lo trae): leído de la ficha del
               aviso y guardado sin teléfonos, correos ni enlaces (docs/app/FB_FOTOS.md). -->
          <section
            v-if="sellerText"
            class="quick-view__seller"
            :aria-labelledby="`${titleId}-seller`"
            data-testid="quick-view-seller"
          >
            <h3 :id="`${titleId}-seller`" class="quick-view__seller-title">
              {{ t('sellerSays') }}
            </h3>
            <p
              class="quick-view__seller-text"
              :class="{ 'quick-view__seller-text--clamped': sellerLong && !sellerOpen }"
            >
              {{ sellerText }}
            </p>
            <VBtn
              v-if="sellerLong"
              variant="text"
              color="link"
              class="quick-view__seller-more cu-btn-flush"
              :aria-expanded="sellerOpen"
              @click="sellerOpen = !sellerOpen"
              >{{ t(sellerOpen ? 'readLess' : 'readAll') }}</VBtn
            >
          </section>
          <slot />
        </div>
      </div>

      <footer
        v-if="!deckMode && !ended"
        class="quick-view__actions"
        :class="{ 'quick-view__actions--review': review }"
      >
        <!-- Celular: dos renglones, cada botón con su palabra (comp del 7/12/2026). Arriba el paso
             principal (la ficha, o el aviso original si no hay ficha); abajo una barra de cuatro:
             Anterior, Ocultar, Guardar y Siguiente, ícono sobre palabra. Tres renglones tapaban «Frente
             a los demás barrios», que en alquileres se ve sin bajar (e2e de la vista rápida). En el
             HTML van en el orden en que se ven, para que el tabulador los recorra igual. En escritorio
             los pasos van en un renglón y las flechas, arriba. -->
        <div
          class="quick-view__primary"
          :class="{ 'quick-view__primary--row': review && $slots.actions }"
        >
          <div v-if="$slots.actions" class="quick-view__extra"><slot name="actions" /></div>
          <!-- Con ficha propia el aviso original va como ícono: «Aviso original» se partía en dos
               renglones a 390 px, y en escritorio «Ver en Mercado Libre» mandaba «Ver ficha completa»
               a un segundo renglón (medido en producción a 1280 px, 5/12/2026). El ícono es el mismo
               que lleva la tarjeta de la lista. -->
          <VBtn
            v-if="externalHref && detailTo && (compact || externalIcon === 'always')"
            :href="externalHref"
            target="_blank"
            :rel="externalRel"
            icon="mdi-open-in-new"
            :size="compact ? 48 : 44"
            variant="text"
            color="link"
            :aria-label="externalLabel || t('original')"
            :title="externalLabel || t('original')"
            data-testid="quick-view-external"
          />
          <!-- Sin ficha propia (un catálogo que sólo enlaza al origen), el aviso original es el
               botón principal. -->
          <VBtn
            v-else-if="externalHref"
            :href="externalHref"
            target="_blank"
            :rel="externalRel"
            :variant="detailTo ? 'outlined' : 'flat'"
            :color="detailTo ? undefined : 'primary'"
            append-icon="mdi-open-in-new"
            class="quick-view__main"
            data-testid="quick-view-external"
          >
            {{ externalLabel || t('original') }}
          </VBtn>
          <VBtn
            v-if="detailTo"
            :to="detailTo"
            color="primary"
            class="quick-view__main"
            data-testid="quick-view-detail"
            @click="emit('detail')"
          >
            {{ compact ? t('detailShort') : t('detail') }}
          </VBtn>
        </div>
        <!-- Facebook a veces tapa el aviso con el cartel de iniciar sesión: mejor saberlo antes. -->
        <p
          v-if="externalHref && !detailTo && facebookId"
          class="quick-view__cta-note"
          data-testid="quick-view-login-note"
        >
          {{ t('facebookLogin') }}
        </p>
        <VBtn
          v-if="navInFooter"
          ref="prevBtn"
          variant="text"
          stacked
          prepend-icon="mdi-chevron-left"
          class="quick-view__nav-btn"
          :disabled="!hasPrev"
          :aria-label="t(nounKey('prev'))"
          data-testid="quick-view-prev"
          @click="emit('prev')"
          >{{ t('prevShort') }}</VBtn
        >
        <!-- Modo repaso: ocultar y guardar, cada uno con su palabra (un ícono solo no se entiende). -->
        <template v-if="review">
          <VBtn
            variant="text"
            prepend-icon="mdi-eye-off-outline"
            :stacked="navInFooter"
            class="quick-view__review-btn"
            :title="compact ? undefined : t('hideKey')"
            data-testid="quick-view-hide"
            @click="emit('hide')"
            >{{ t('hide') }}</VBtn
          >
          <VBtn
            variant="text"
            color="link"
            :prepend-icon="saved ? 'mdi-heart' : 'mdi-heart-outline'"
            :stacked="navInFooter"
            class="quick-view__review-btn"
            :aria-pressed="saved"
            :title="compact ? undefined : t('saveKey')"
            data-testid="quick-view-save"
            @click="emit('save', false)"
            >{{ t(saved ? 'saved' : 'save') }}</VBtn
          >
        </template>
        <VBtn
          v-if="navInFooter"
          ref="nextBtn"
          variant="text"
          stacked
          prepend-icon="mdi-chevron-right"
          class="quick-view__nav-btn"
          :disabled="!hasNext"
          :aria-label="t(nounKey('next'))"
          data-testid="quick-view-next"
          @click="emit('next')"
          >{{ t('nextShort') }}</VBtn
        >
      </footer>
    </div>
  </VDialog>
</template>

<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { useDisplay } from 'vuetify'
import type { QuickViewFact, QuickViewNotice } from '~/utils/directoryQuickView'
import { facebookGallery, facebookItemIdFromUrl, withFacebookFacts } from '~/utils/facebookItem'
import { publishedText } from '~/utils/publishedAgo'
import type { ComparablesSource } from '~/utils/listingComparables'
import { sellerTextFindings, type CardPrice } from '~/utils/sellerText'
import { slugifyText } from '~/utils/longform'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    pictures: readonly string[]
    price: string
    /** El precio en número: contra él se compara el que escribe el vendedor (avisos de Facebook). */
    cardPrice?: CardPrice | null
    priceNote?: string | null
    /** Una línea contra autos iguales; sólo cuando hay con qué comparar. */
    compare?: string | null
    /** Los avisos con los que compara esa línea; sin valor, la línea va sola. */
    comparables?: ComparablesSource | null
    notices?: readonly QuickViewNotice[]
    facts: readonly QuickViewFact[]
    /** La ficha propia; null en un catálogo que sólo enlaza al aviso original. */
    detailTo?: string | null
    externalHref?: string | null
    externalLabel?: string
    /** El enlace al aviso original va sólo como ícono (44 px): nunca, en el celular o siempre. */
    externalIcon?: 'never' | 'compact' | 'always'
    /** «Aviso 3 de 214»: la posición en la lista y su total. */
    position: number
    /** Qué se recorre: avisos, modelos (la tabla de modelos de bicis y monopatines) o negocios. */
    noun?: 'listing' | 'model' | 'business'
    total: number | null
    hasPrev: boolean
    hasNext: boolean
    /** La ficha (galería completa) todavía no llegó; lo de la lista ya está a la vista. */
    loading?: boolean
    /** El nombre de las fotos descargadas, sin número ni extensión; por defecto, el título. */
    downloadName?: string
    /** Una línea bajo el título: dónde queda («Pocitos, Montevideo»). */
    subtitle?: string
    /** Qué es el precio, a su lado: «Alquiler + gastos comunes». */
    priceLabel?: string
    compareIcon?: string
    /** El ícono (y el texto) del aviso sin fotos: cada directorio pone el suyo. */
    noPhotoIcon?: string
    noPhotoLabel?: string
    /** El crédito de cada foto, en el orden de `pictures`: «Foto: InfoCasas». */
    credits?: readonly (string | null | undefined)[]
    /**
     * Cuántas fotos tiene el aviso cuando `pictures` todavía no las trae todas: el contador dice el
     * total y la tira de miniaturas reserva el lugar de las que faltan.
     */
    pictureTotal?: number | null
    /**
     * La foto en la que abre el aviso (la que se tocó en su tarjeta). Sin valor, cada aviso empieza
     * en la primera y reabrir el mismo lo deja donde estaba.
     */
    startPhoto?: number | null
    /** Apagado cuando las fotos son de terceros. */
    downloadable?: boolean
    externalRel?: string
    /**
     * El modo repaso (docs/app/MODO_REPASO.md), con el nombre del directorio para medirlo
     * ('alquileres', 'autos'); null = la vista rápida de siempre.
     */
    review?: string | null
    /**
     * El directorio de un aviso de Facebook, como lo nombra `LISTING_WATCH_FEEDS`: con él, y sólo
     * con él, la vista ofrece «Avisarme si se vende». Sin valor (alquileres, ventas, los modelos de
     * movilidad) no hay botón.
     */
    watchFeed?: string | null
    /** El aviso abierto ya está guardado. */
    saved?: boolean
    /** Cuántos avisos guardó en este directorio. */
    savedCount?: number
    /** Lo último que se puede deshacer: ocultar, o guardar desde las cartas; null = nada. */
    lastAction?: 'hide' | 'save' | null
    /** Se repasaron todos los avisos cargados: en vez del aviso, cómo seguir. */
    ended?: boolean
  }>(),
  {
    noun: 'listing',
    review: null,
    watchFeed: null,
    saved: false,
    savedCount: 0,
    lastAction: null,
    ended: false,
    cardPrice: null,
    priceNote: null,
    compare: null,
    comparables: null,
    notices: () => [],
    detailTo: null,
    externalHref: null,
    externalLabel: '',
    externalIcon: 'never',
    loading: false,
    downloadName: '',
    subtitle: '',
    priceLabel: '',
    compareIcon: 'mdi-trending-down',
    noPhotoIcon: 'mdi-car-outline',
    noPhotoLabel: '',
    credits: () => [],
    pictureTotal: null,
    startPhoto: null,
    downloadable: true,
    externalRel: 'noopener nofollow',
  }
)
const emit = defineEmits<{
  'update:open': [value: boolean]
  prev: []
  next: []
  /** Se tocó «Ver ficha»: la lista recuerda la búsqueda y el aviso antes de navegar. */
  detail: []
  /** Ya cerrada y con el foco devuelto: la lista puede llevarlo al aviso que quedó a la vista. */
  closed: []
  /**
   * Guardar. `advance`: desde la vista de cartas, que guarda (nunca saca de guardados) y pasa al
   * siguiente; desde la ficha corta alterna y se queda en el aviso.
   */
  save: [advance: boolean]
  /** Ocultar este aviso de la lista y pasar al siguiente (la lista ofrece deshacer). */
  hide: []
  undo: []
  'show-saved': []
}>()

const { smAndDown } = useDisplay()
const compact = computed(() => smAndDown.value)
const titleId = useId()
/** La galería maneja sus propias flechas (de foto en foto): ver `onArrow`. */
const galleryEl = ref<ComponentPublicInstance | null>(null)
/** Uno por aviso: al cambiar, la galería se arma de nuevo (ver el VWindow). */
const listingId = computed(() => props.title + props.position)

// Un aviso de Facebook Marketplace trae en su tarjeta UNA foto recortada a 261 px y nada más. Lo que
// el job `currency-fb-photos` leyó de su ficha (todas las fotos, copiadas porque las de Facebook
// vencen; el texto del vendedor, el estado y la marca) se pide al abrirlo y reemplaza o completa lo
// de la tarjeta (docs/app/FB_FOTOS.md). Para los demás portales no cambia nada.
const facebookId = computed(() => facebookItemIdFromUrl(props.externalHref))
const facebook = useFacebookItem(
  () => props.externalHref,
  () => props.open
)
const gallery = computed(() => facebookGallery(props.pictures, facebook.value))
/** Las fotos copiadas son del mismo portal que la de la tarjeta: el mismo crédito para todas. */
const galleryCredits = computed(() =>
  gallery.value === props.pictures || !props.credits[0]
    ? props.credits
    : gallery.value.map(() => props.credits[0])
)
const shownFacts = computed(() =>
  withFacebookFacts(
    props.facts,
    facebook.value,
    { condition: t('condition'), brand: t('brand'), published: t('published') },
    publishedText(facebook.value?.publishedAt, locale.value)
  )
)
// Lo que el texto del vendedor dice y la tarjeta no (utils/sellerText.ts): se cita, nunca se
// concluye. «VENDIDO» en el texto calla si Facebook ya lo marcó vendido: sería decirlo dos veces.
const shownNotices = computed<QuickViewNotice[]>(() => {
  const item = facebook.value
  if (item?.status === 'gone')
    return [
      ...props.notices,
      { type: 'warning', text: t(`facebookGone.${item.state ?? 'paused'}`) },
    ]
  if (item?.status !== 'ok') return [...props.notices]
  const said = sellerTextFindings(item.description, props.cardPrice).map(finding => ({
    type: finding.kind === 'otherPrice' ? ('info' as const) : ('warning' as const),
    text: t(`seller.${finding.kind}`, { quote: finding.quote }),
  }))
  return [...props.notices, ...said]
})
const sellerText = computed(() => facebook.value?.description ?? null)
/** Un texto largo abre en unas líneas y se lee entero con un toque. */
const sellerLong = computed(() => (sellerText.value?.length ?? 0) > 360)
const sellerOpen = ref(false)
watch(listingId, () => {
  sellerOpen.value = false
})
/** En el celular, Anterior y Siguiente van abajo con su palabra; en las cartas, arriba. */
const navInFooter = computed(() => compact.value && !deckMode.value && !props.ended)
/** Pantalla completa: sólo en escritorio (el celular ya la ocupa) y fuera de las cartas. */
const canExpand = computed(() => !compact.value && !deckMode.value)
const expanded = computed(() => canExpand.value && preferences.expanded.value)
function toggleExpanded() {
  const next = !expanded.value
  preferences.setExpanded(next)
  track('quick_view_expand', { feed: props.review || undefined, expanded: next })
}

const startAt = () =>
  Math.min(Math.max(props.startPhoto ?? 0, 0), Math.max(gallery.value.length - 1, 0))
const photo = ref(startAt())
// Otro aviso empieza en su primera foto, o en la que se tocó en su tarjeta.
watch(listingId, () => {
  photo.value = startAt()
})
// La galería vuelve a la primera foto si se queda sin la elegida (components/directory/Gallery.vue).
const viewerOpen = ref(false)

// Atrás cierra la vista rápida en vez de salir de la lista; el de Vuetify queda apagado arriba.
useOverlayHistory(() => props.open, { close: () => emit('update:open', false) })

/** Quien tenía el foco al abrir (la foto o el botón de la tarjeta): ahí vuelve al cerrar. */
let opener: HTMLElement | null = null
function rememberOpener() {
  const active = document.activeElement
  opener = active instanceof HTMLElement && active !== document.body ? active : null
}
if (import.meta.client && props.open) rememberOpener()
watch(
  () => props.open,
  async (open, was) => {
    if (open === was) return
    if (open) {
      rememberOpener()
      if (props.startPhoto !== null) photo.value = startAt()
      return
    }
    // Cerrar la vista rápida cierra también la pantalla completa.
    viewerOpen.value = false
    const target = opener
    opener = null
    await nextTick()
    if (target?.isConnected) target.focus({ preventScroll: true })
    emit('closed')
  }
)

const { t, locale } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      close: 'Cerrar',
      prev: 'Aviso anterior',
      next: 'Aviso siguiente',
      position: 'Aviso {n} de {total}',
      positionAlone: 'Aviso {n}',
      modelPrev: 'Modelo anterior',
      modelNext: 'Modelo siguiente',
      modelPosition: 'Modelo {n} de {total}',
      modelPositionAlone: 'Modelo {n}',
      businessPrev: 'Negocio anterior',
      businessNext: 'Negocio siguiente',
      businessPosition: 'Negocio {n} de {total}',
      businessPositionAlone: 'Negocio {n}',
      loading: 'Cargando las fotos',
      detail: 'Ver ficha completa',
      detailShort: 'Ver ficha',
      original: 'Aviso original',
      hide: 'Ocultar',
      hideKey: 'Ocultar de la lista (tecla O)',
      save: 'Guardar',
      saved: 'Guardado',
      saveKey: 'Guardar para ver después o comparar (tecla G)',
      savedList: 'Tus guardados ({n})',
      showCards: 'Ver de a una carta',
      showDetail: 'Ver la ficha corta',
      tryCards: 'Probar cartas',
      hintClose: 'Cerrar la ayuda',
      hiddenNotice: 'Oculto: no vuelve a aparecer en esta lista.',
      undo: 'Deshacer',
      hintSwipe: 'Pasá de uno a otro con los botones de abajo.',
      hintKeys:
        'Con el teclado: ← y → pasan de uno a otro, G guarda, O oculta y F pone la pantalla completa.',
      hintCards:
        'Arrastrá la carta: a la derecha la guardás, a la izquierda la ocultás. Tocá el centro para ver el detalle.',
      endTitle: 'Repasaste todo lo cargado',
      endSaved: 'Guardaste {n}. Desde tus guardados los podés comparar.',
      endNone: 'Volvé a la lista para cargar más o cambiar la búsqueda.',
      backToList: 'Volver a la lista',
      more: 'Más opciones',
      prevShort: 'Anterior',
      nextShort: 'Siguiente',
      expand: 'Pantalla completa',
      expandExit: 'Salir de pantalla completa',
      expandKey: 'Ver a pantalla completa (tecla F)',
      expandExitKey: 'Volver a la ventana (tecla F)',
      sellerSays: 'Lo que dice el vendedor',
      readAll: 'Leer todo',
      readLess: 'Leer menos',
      facebookLogin: 'Puede pedirte iniciar sesión',
      facebookGone: {
        sold: 'Facebook dice que este aviso ya se vendió.',
        reserved: 'Facebook dice que está reservado.',
        paused: 'El vendedor lo pausó o lo sacó de Marketplace.',
        removed: 'Facebook dice que esta publicación ya no está disponible.',
      },
      seller: {
        otherPrice: 'En su texto, el vendedor escribe otro precio: «{quote}».',
        forParts: 'El vendedor escribe «{quote}»: puede que no funcione.',
        notWorking: 'El vendedor escribe «{quote}».',
        soldInText: 'El texto del vendedor dice «{quote}»: puede que ya no esté.',
      },
      condition: 'Estado',
      brand: 'Marca',
      published: 'Publicado',
    },
    en: {
      close: 'Close',
      prev: 'Previous listing',
      next: 'Next listing',
      position: 'Listing {n} of {total}',
      positionAlone: 'Listing {n}',
      modelPrev: 'Previous model',
      modelNext: 'Next model',
      modelPosition: 'Model {n} of {total}',
      modelPositionAlone: 'Model {n}',
      businessPrev: 'Previous business',
      businessNext: 'Next business',
      businessPosition: 'Business {n} of {total}',
      businessPositionAlone: 'Business {n}',
      loading: 'Loading the listing photos',
      detail: 'See full listing',
      detailShort: 'Full listing',
      original: 'Original listing',
      hide: 'Hide',
      hideKey: 'Hide from the list (O key)',
      save: 'Save',
      saved: 'Saved',
      saveKey: 'Save to see later or compare (G key)',
      savedList: 'Your saved items ({n})',
      showCards: 'See one card at a time',
      showDetail: 'See the summary',
      tryCards: 'Try cards',
      hintClose: 'Close the tip',
      hiddenNotice: 'Hidden: it will not show up in this list again.',
      undo: 'Undo',
      hintSwipe: 'Move from one to the next with the buttons below.',
      hintKeys:
        'With the keyboard: ← and → move from one to the next, G saves, O hides and F goes full screen.',
      hintCards:
        'Drag the card: right to save it, left to hide it. Tap the middle to see the details.',
      endTitle: 'You went through everything loaded',
      endSaved: 'You saved {n}. You can compare them from your saved items.',
      endNone: 'Go back to the list to load more or change the search.',
      backToList: 'Back to the list',
      more: 'More options',
      prevShort: 'Previous',
      nextShort: 'Next',
      expand: 'Full screen',
      expandExit: 'Exit full screen',
      expandKey: 'See it full screen (F key)',
      expandExitKey: 'Back to the window (F key)',
      sellerSays: 'What the seller says',
      readAll: 'Read all',
      readLess: 'Read less',
      facebookLogin: 'It may ask you to log in',
      facebookGone: {
        sold: 'Facebook says this listing has already been sold.',
        reserved: 'Facebook says this listing is reserved.',
        paused: 'The seller paused it or took it off Marketplace.',
        removed: 'Facebook says this listing is no longer available.',
      },
      seller: {
        otherPrice: 'In their text, the seller gives another price: «{quote}».',
        forParts: 'The seller writes «{quote}»: it may not work.',
        notWorking: 'The seller writes «{quote}».',
        soldInText: "The seller's text says «{quote}»: it may be gone.",
      },
      condition: 'Condition',
      brand: 'Brand',
      published: 'Posted',
    },
    pt: {
      close: 'Fechar',
      prev: 'Anúncio anterior',
      next: 'Próximo anúncio',
      position: 'Anúncio {n} de {total}',
      positionAlone: 'Anúncio {n}',
      modelPrev: 'Modelo anterior',
      modelNext: 'Próximo modelo',
      modelPosition: 'Modelo {n} de {total}',
      modelPositionAlone: 'Modelo {n}',
      businessPrev: 'Negócio anterior',
      businessNext: 'Próximo negócio',
      businessPosition: 'Negócio {n} de {total}',
      businessPositionAlone: 'Negócio {n}',
      loading: 'Carregando as fotos do anúncio',
      detail: 'Ver anúncio completo',
      detailShort: 'Ver anúncio',
      original: 'Anúncio original',
      hide: 'Ocultar',
      hideKey: 'Ocultar da lista (tecla O)',
      save: 'Salvar',
      saved: 'Salvo',
      saveKey: 'Salvar para ver depois ou comparar (tecla G)',
      savedList: 'Seus salvos ({n})',
      showCards: 'Ver um cartão por vez',
      showDetail: 'Ver o resumo',
      tryCards: 'Testar cartões',
      hintClose: 'Fechar a dica',
      hiddenNotice: 'Oculto: não volta a aparecer nesta lista.',
      undo: 'Desfazer',
      hintSwipe: 'Passe de um a outro com os botões de baixo.',
      hintKeys:
        'Com o teclado: ← e → passam de um a outro, G salva, O oculta e F põe em tela cheia.',
      hintCards:
        'Arraste o cartão: para a direita salva, para a esquerda oculta. Toque no meio para ver os detalhes.',
      endTitle: 'Você viu tudo o que foi carregado',
      endSaved: 'Você salvou {n}. Pode compará-los nos seus salvos.',
      endNone: 'Volte para a lista para carregar mais ou mudar a busca.',
      backToList: 'Voltar para a lista',
      more: 'Mais opções',
      prevShort: 'Anterior',
      nextShort: 'Próximo',
      expand: 'Tela cheia',
      expandExit: 'Sair da tela cheia',
      expandKey: 'Ver em tela cheia (tecla F)',
      expandExitKey: 'Voltar à janela (tecla F)',
      sellerSays: 'O que diz o vendedor',
      readAll: 'Ler tudo',
      readLess: 'Ler menos',
      facebookLogin: 'Pode pedir para você entrar',
      facebookGone: {
        sold: 'O Facebook diz que este anúncio já foi vendido.',
        reserved: 'O Facebook diz que este anúncio está reservado.',
        paused: 'O vendedor pausou o anúncio ou o tirou do Marketplace.',
        removed: 'O Facebook diz que este anúncio não está mais disponível.',
      },
      seller: {
        otherPrice: 'No texto, o vendedor escreve outro preço: «{quote}».',
        forParts: 'O vendedor escreve «{quote}»: pode não funcionar.',
        notWorking: 'O vendedor escreve «{quote}».',
        soldInText: 'O texto do vendedor diz «{quote}»: pode já não estar disponível.',
      },
      condition: 'Estado',
      brand: 'Marca',
      published: 'Publicado',
    },
  },
})
/** La clave del texto que nombra lo que se recorre: «Aviso anterior», «Modelo anterior»… */
function nounKey(key: 'prev' | 'next' | 'position' | 'positionAlone'): string {
  return props.noun === 'listing' ? key : `${props.noun}${key[0]!.toUpperCase()}${key.slice(1)}`
}
const positionLabel = computed(() => {
  const n = props.position.toLocaleString(locale.value)
  return props.total
    ? t(nounKey('position'), { n, total: props.total.toLocaleString(locale.value) })
    : t(nounKey('positionAlone'), { n })
})

/** VDialog reemite su modelo al montar: sólo se propaga un cambio real (ver directory/FilterPanel). */
function syncOpen(value: boolean) {
  if (value !== props.open) emit('update:open', value)
}
/**
 * Con `persistent` Vuetify no la cierra. Avisa sólo al popup de más arriba, pero eso lo actualiza un
 * turno después de abrir otro: Escape en ese instante cerraba los dos. Se mira qué hay dibujado.
 */
function onEscape() {
  if (!compact.value) return
  const layers = Array.from(document.querySelectorAll<HTMLElement>('.v-dialog.v-overlay--active'))
  const height = (layer: HTMLElement) => Number(getComputedStyle(layer).zIndex) || 0
  const top = layers.sort((a, b) => height(a) - height(b)).at(-1)
  if (top?.querySelector('.quick-view')) emit('update:open', false)
}

// En el primer aviso o en el último, la flecha que se acaba de usar se deshabilita: el foco se
// pasa a la otra, que si no caía al body y el teclado quedaba fuera del diálogo.
const prevBtn = ref<{ $el?: HTMLElement } | null>(null)
const nextBtn = ref<{ $el?: HTMLElement } | null>(null)
watch(
  () => [props.hasPrev, props.hasNext] as const,
  ([hasPrev, hasNext]) => {
    const active = document.activeElement
    const prev = prevBtn.value?.$el
    const next = nextBtn.value?.$el
    if (!hasPrev && hasNext && active === prev) next?.focus()
    else if (!hasNext && hasPrev && active === next) prev?.focus()
  },
  // Antes de que el botón se deshabilite: un botón deshabilitado ya perdió el foco.
  { flush: 'pre' }
)

/**
 * Las flechas del teclado pasan de aviso. Dentro de la galería las maneja el VWindow (de foto en
 * foto), y en un campo o botón con su propio uso de las flechas no se tocan.
 */
function onArrow(event: KeyboardEvent, direction: 'prev' | 'next') {
  const target = event.target as HTMLElement | null
  if (target && (galleryEl.value?.$el as HTMLElement | undefined)?.contains(target)) return
  if (target?.closest('input, textarea, select, [role="slider"]')) return
  if (direction === 'prev' ? !props.hasPrev : !props.hasNext) return
  event.preventDefault()
  emit(direction)
}

// --- Modo repaso (docs/app/MODO_REPASO.md). -------------------------------------------------
const track = useTrack()
const preferences = useReviewPreferences()
const deckMode = computed(() => !!props.review && preferences.layout.value === 'cards')
const showHint = computed(
  // Sin mirar `open`: al cerrar, la ayuda se iba antes que el diálogo y todo pegaba un salto.
  () => !!props.review && !props.ended && !preferences.hintSeen.value
)
const hintText = computed(() => {
  if (deckMode.value) return t('hintCards')
  return compact.value ? t('hintSwipe') : t('hintKeys')
})
const dismissHint = () => preferences.dismissHint()

function toggleLayout() {
  const next = deckMode.value ? 'detail' : 'cards'
  preferences.setLayout(next)
  track('review_layout', { feed: props.review, layout: next })
}

/** La carta salió de pantalla: guardar (sin sacar de guardados) u ocultar, y pasar al siguiente. */
function onDeckDecision(decision: 'save' | 'hide') {
  dismissHint()
  if (decision === 'save') emit('save', true)
  else emit('hide')
}

/**
 * F alterna la pantalla completa; en el modo repaso, G guarda y O oculta. Con la misma regla que
 * las flechas: no dentro de un campo.
 */
function onReviewKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
  const key = event.key.toLowerCase()
  if (key === 'f' && canExpand.value) {
    event.preventDefault()
    toggleExpanded()
    return
  }
  if (!props.review || props.ended) return
  if (key === 'g') {
    event.preventDefault()
    emit('save', deckMode.value)
  } else if (key === 'o') {
    event.preventDefault()
    emit('hide')
  }
}

// Deslizar el texto ya no pasa de aviso (7/12/2026): se disparaba al querer bajar o al apoyar el
// dedo, y quien no lo sabía veía cambiar el aviso sin entender por qué. Pasar de aviso es Anterior y
// Siguiente, con su palabra; deslizar queda en la vista de cartas, donde es el gesto declarado.
const scrollEl = ref<HTMLElement | null>(null)
// El aviso nuevo empieza arriba, no en el scroll del anterior.
watch(listingId, () => {
  scrollEl.value?.scrollTo({ top: 0 })
})
</script>

<style scoped>
.quick-view {
  display: grid;
  /* Mitad y mitad: con la galería más ancha los dos botones del pie no entraban en un renglón. */
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  grid-template-areas:
    'media bar'
    'media hint'
    'media body'
    'media actions';
  /* 880 px de alto, o lo que entre: en una pantalla grande se lee la ficha corta sin deslizar. Fijo,
     no «hasta»: lo que llega después de abrir (fotos, texto del vendedor) no agranda el popup, y
     Anterior y Siguiente quedan bajo el mouse de un aviso a otro. */
  height: min(880px, calc(100dvh - 48px));
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 16px 40px rgba(20, 25, 40, 0.14);
}
.quick-view__bar {
  grid-area: bar;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 8px 0 20px;
}
/* Con dos cifras la insignia es más ancha que el círculo del botón: que no la recorte. La onda del
   toque sigue contenida (su contenedor tiene su propio recorte). */
.quick-view__saved {
  overflow: visible;
}
.quick-view__position {
  flex: 1;
  font-size: var(--cu-font-secondary);
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  font-variant-numeric: tabular-nums;
}
/* Los botones dicen su palabra como se escribe, sin mayúsculas: se leen mejor. `:deep` porque los de
   cada bloque (repuestos, «Avisarme si se vende») son de otro componente y seguían en mayúsculas. */
.quick-view :deep(.v-btn) {
  text-transform: none;
  letter-spacing: normal;
}
.quick-view__back {
  min-height: 48px;
  padding-inline: 8px 12px;
  font-size: var(--cu-font-secondary);
}
.quick-view__media {
  grid-area: media;
  position: relative;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  /* Las fotos de los avisos vienen de cualquier tamaño: un fondo oscuro las enmarca a todas igual. */
  background: #0a0e1a;
  min-height: 0;
}
.quick-view__gallery {
  /* La foto toma el alto que deja la tira: el del popup es fijo. */
  --gallery-min: 0px;
}
/* En una pantalla ancha la foto se lleva más que el texto: el texto ya entra en 520 px. */
@media (min-width: 1280px) {
  .quick-view:not(.quick-view--deck):not(.quick-view--ended):not(.quick-view--compact):not(
      .quick-view--expanded
    ) {
    grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  }
}
/* Anterior, Siguiente y Pantalla completa, con su palabra en la barra. */
.quick-view__step,
.quick-view__expand {
  min-height: 40px;
  font-weight: 600;
}
.quick-view__expand {
  padding-inline: 10px 12px;
}
/* Una nota sobre la galería (no se pudo traer el resto), en la columna oscura. */
.quick-view__media-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 0 12px 12px;
  color: #d5dae6;
  font-size: 0.8rem;
  line-height: 1.4;
}
.quick-view__loading {
  position: absolute;
  inset: 0 0 auto;
  /* Sólo si la ficha tarda: en una respuesta normal era una línea que aparecía y se iba. */
  animation: quick-view-late 160ms ease-out 700ms both;
}
@keyframes quick-view-late {
  from {
    opacity: 0;
  }
}
/* En escritorio la galería y los datos son dos columnas; en el celular, una sola zona que se desliza. */
.quick-view__scroll {
  display: contents;
}
.quick-view__body {
  grid-area: body;
  display: flex;
  flex-direction: column;
  gap: 12px;
  /* Lo que no declara tamaño (un aviso, un párrafo de un bloque) hereda éste y no los 16px de la
     página, que lo dejaban más grande que el título de su propio bloque. */
  font-size: var(--cu-font-list);
  padding: 8px 20px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
/* El cuerpo scrollea: cada bloque mide su contenido. Sin esto la tabla (overflow: hidden) quedaba
   en 0 px al sumar consumo y medidas, y VAlert, que trae `flex: 1 1 0%`, quedaba en un renglón
   cortado. */
.quick-view__body > * {
  flex: none;
}
.quick-view__title {
  margin: 0;
  /* Rol Title de DESIGN.md con el peso de Headline, como el encabezado del cajón de filtros. */
  text-wrap: balance;
}
.quick-view__subtitle {
  margin: 4px 0 0;
  font-size: 0.875rem;
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.quick-view__price {
  margin: 0;
  font-size: var(--cu-font-section);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
}
.quick-view__price-label {
  margin-inline-start: 4px;
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.quick-view__price small {
  display: block;
  margin-top: 4px;
  font-size: 0.8rem;
  font-weight: 400;
  line-height: 1.45;
  letter-spacing: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.quick-view__compare {
  margin: 0;
  font-size: 0.875rem;
}
.quick-view__seller {
  display: grid;
  gap: 4px;
}
/* Los mismos tamaños que los bloques de abajo (cars/FigureBlock.vue). */
.quick-view__seller-title {
  margin: 0;
  font-size: var(--cu-font-list);
  font-weight: 700;
}
.quick-view__seller-text {
  margin: 0;
  font-size: var(--cu-font-list);
  line-height: 1.55;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.quick-view__seller-text--clamped {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
  line-clamp: 6;
  overflow: hidden;
}
.quick-view__seller-more {
  justify-self: start;
  min-height: 44px;
}
/* El teléfono del vendedor es un bloque más: el aire lo pone la columna y su título mide lo mismo. */
/* Un bloque con título propio: más aire arriba que abajo, y el título del tamaño de los demás. */
.quick-view__body > :deep(.interest),
.quick-view__body > :deep(.land-where) {
  margin-top: 8px;
}
.quick-view__body :deep(.interest__title) {
  font-size: var(--cu-font-list);
}
.quick-view__body :deep(.contact-reveal) {
  margin-top: 0;
}
.quick-view__body :deep(.contact-reveal__title) {
  font-size: var(--cu-font-list);
}
/* En escritorio cada botón mide su texto («Ver en Mercado Libre» partía en dos renglones). */
.quick-view__actions {
  grid-area: actions;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
/* En escritorio el renglón es uno solo: el contenedor del paso principal no arma caja propia. */
.quick-view__primary {
  display: contents;
}
/* Con ocultar, guardar y además un botón del directorio no entra en uno: los pasos van juntos en el segundo. */
.quick-view__primary--row {
  display: flex;
  flex: 1 0 100%;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}
/* Lo que suma cada directorio (guardar) va al otro extremo de los dos pasos. */
.quick-view__extra {
  display: flex;
  align-items: center;
  margin-inline-end: auto;
}
/* El aviso bajo los pasos, a la derecha. */
.quick-view__cta-note {
  flex-basis: 100%;
  order: 2;
  margin: -4px 0 0;
  text-align: end;
  font-size: var(--cu-font-meta);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* --- Modo repaso (docs/app/MODO_REPASO.md). --- */
.quick-view__hint {
  grid-area: hint;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 16px 0 20px;
  padding: 4px 4px 4px 12px;
  border-radius: 8px;
  background: rgba(var(--v-theme-primary), 0.08);
  font-size: var(--cu-font-meta);
  line-height: 1.4;
}
.quick-view__hint-text {
  flex: 1;
  min-width: 0;
}
/* En escritorio, ocultar y guardar a la izquierda; los pasos hacia afuera a la derecha. Se tocan
   uno tras otro al repasar: 44 px como cualquier blanco táctil, también con el mouse. En el HTML
   van después del paso principal, que en el celular es el primer renglón. */
.quick-view__review-btn {
  order: -1;
  min-height: 44px;
}
.quick-view__actions--review .quick-view__review-btn + .quick-view__review-btn {
  margin-inline-end: auto;
}
.quick-view__end {
  grid-area: body;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 8px;
  padding: 32px 24px;
  text-align: center;
}
.quick-view__end p {
  margin: 0;
}
.quick-view__end-title {
  font-size: var(--cu-font-lead);
  font-weight: 700;
}
.quick-view__end-text {
  max-width: 36ch;
  font-size: 0.875rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.quick-view__end-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-top: 8px;
}
.quick-view__end-actions .v-btn {
  min-height: 44px;
}
/* La vista de cartas y el final ocupan el diálogo entero: sin galería al costado. */
.quick-view--deck,
.quick-view--ended {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto auto minmax(0, 1fr);
  grid-template-areas:
    'bar'
    'hint'
    'body';
}
.quick-view--deck {
  height: min(720px, calc(100dvh - 48px));
}
.quick-view__deck {
  grid-area: body;
}
/* Pantalla completa (escritorio): la foto ocupa lo que sobra, el texto una columna de lectura. */
.quick-view.quick-view--expanded {
  grid-template-columns: minmax(0, 1.7fr) minmax(400px, 1fr);
  height: 100%;
  border-radius: 0;
  box-shadow: none;
}
.quick-view--expanded .quick-view__bar {
  gap: 8px;
  padding: 12px 12px 4px 24px;
}
/* Celular: una columna, la barra arriba, los dos pasos fijos abajo, todo lo demás se desliza. */
.quick-view--compact {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  grid-template-areas:
    'bar'
    'hint'
    'scroll'
    'actions';
  height: 100%;
  border-radius: 0;
  box-shadow: none;
}
.quick-view--compact .quick-view__bar {
  padding: 4px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.quick-view--compact .quick-view__position {
  text-align: center;
}
/* De a una carta, las flechas también van en la barra: «Aviso 1 de 2179» quedaba en tres renglones. */
.quick-view--compact.quick-view--deck .quick-view__position {
  font-size: var(--cu-font-label);
  line-height: 1.3;
}
.quick-view--compact.quick-view--deck .quick-view__back {
  padding-inline: 4px;
}
.quick-view--compact .quick-view__scroll {
  grid-area: scroll;
  display: block;
  /* Con su alto como medida (cqh), la foto sabe cuánto lugar hay de verdad, con ayuda o sin ella. */
  container-type: size;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.quick-view--compact .quick-view__body {
  padding: 16px 16px 24px;
  overflow: visible;
}
.quick-view--compact .quick-view__gallery {
  /* 4:3 a todo el ancho, salvo que no deje lugar para el título y el precio (184 px: el título en
     hasta tres renglones, su bajada y la cifra). En un teléfono bajo cede la foto, no el precio. */
  --gallery-height: clamp(160px, 100cqh - 184px, 75cqw);
}
/* Dos renglones: el paso principal a todo el ancho y, abajo, una barra de hasta cuatro botones
   iguales (Anterior, Ocultar, Guardar, Siguiente), ícono sobre palabra, de 56 px. */
.quick-view--compact .quick-view__actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 4px;
  row-gap: 8px;
  padding: 8px 8px calc(4px + env(safe-area-inset-bottom, 0px));
}
.quick-view--compact .quick-view__actions--review {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.quick-view--compact .quick-view__primary,
.quick-view--compact .quick-view__cta-note {
  grid-column: 1 / -1;
  margin-inline: 4px;
}
.quick-view--compact .quick-view__primary {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
}
.quick-view--compact .quick-view__main {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 48px;
  font-size: 1rem;
  font-weight: 600;
}
.quick-view--compact .quick-view__extra {
  flex: none;
  margin-inline-end: 0;
}
/* La nota de Facebook va pegada al botón que la necesita, no debajo de la barra: el `order` de
   escritorio la manda al final. */
.quick-view--compact .quick-view__cta-note {
  order: 0;
  margin-top: -4px;
  text-align: center;
}
/* La barra va debajo, en el orden del HTML (el `order` de escritorio no corre acá). */
.quick-view--compact .quick-view__actions .quick-view__review-btn,
.quick-view--compact .quick-view__nav-btn {
  order: 0;
  min-width: 0;
  height: 56px;
  margin: 0;
  padding-inline: 2px;
  font-size: 0.875rem;
  font-weight: 600;
}
/* En el celular la ayuda es una franja de borde a borde bajo la barra, no una caja con margen: entre
   la barra y la foto, la caja dejaba ver el fondo del diálogo alrededor y se leía como dos fondos. */
.quick-view--compact .quick-view__hint {
  margin: 0;
  padding: 4px 4px 4px 16px;
  border-radius: 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.quick-view--compact.quick-view--deck,
.quick-view--compact.quick-view--ended {
  grid-template-rows: auto auto minmax(0, 1fr);
  grid-template-areas:
    'bar'
    'hint'
    'body';
  height: 100%;
}
</style>

<style>
/* El diálogo recibe el foco para atraparlo adentro; el anillo visible es el de cada control,
   no un rectángulo alrededor de la tarjeta redondeada. */
.quick-view-dialog > .v-overlay__content:focus-visible {
  outline: none;
}
</style>
