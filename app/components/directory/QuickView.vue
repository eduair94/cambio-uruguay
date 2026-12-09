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
  -->
  <VDialog
    :model-value="open"
    :fullscreen="compact || expanded"
    :max-width="compact || expanded ? undefined : deckMode ? 520 : 1280"
    transition="quick-view-transition"
    class="quick-view-dialog"
    :close-on-back="false"
    :aria-labelledby="titleId"
    data-testid="quick-view"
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
          <div
            ref="galleryEl"
            class="quick-view__gallery"
            :aria-label="t('photos')"
            :aria-busy="pendingPictures > 0"
          >
            <!-- Uno nuevo por aviso: al cambiarle las fotos, VWindow conservaba la selección
                 anterior y un aviso abría en su sexta foto. -->
            <!-- Las flechas también en el celular, de 48 px: deslizar la foto no se descubre solo. -->
            <VWindow
              v-if="gallery.length"
              :key="listingId"
              v-model="photo"
              :show-arrows="gallery.length < 2 ? false : compact ? true : 'hover'"
              class="quick-view__window"
            >
              <VWindowItem v-for="(url, index) in gallery" :key="url" :value="index">
                <img
                  v-if="!failed.has(url)"
                  :src="url"
                  :alt="t('photoOf', { n: index + 1, total: gallery.length, title })"
                  class="quick-view__photo"
                  referrerpolicy="no-referrer"
                  :loading="index === 0 ? 'eager' : 'lazy'"
                  @click="viewerOpen = true"
                  @error="markFailed(url)"
                />
                <span v-else class="quick-view__nophoto">
                  <VIcon icon="mdi-image-off-outline" size="48" />
                </span>
              </VWindowItem>
            </VWindow>
            <span v-else class="quick-view__nophoto">
              <VIcon :icon="noPhotoIcon" size="56" />
              <span v-if="noPhotoLabel">{{ noPhotoLabel }}</span>
            </span>
            <div v-if="gallery.length" class="quick-view__tools">
              <VBtn
                v-if="downloadable"
                icon="mdi-download"
                size="small"
                variant="flat"
                :loading="saving"
                :aria-label="t('download')"
                data-testid="quick-view-download"
                @click="download"
              />
              <VBtn
                prepend-icon="mdi-arrow-expand"
                size="small"
                variant="flat"
                :title="t('fullscreen')"
                data-testid="quick-view-fullscreen"
                @click="viewerOpen = true"
                >{{ t('enlarge') }}</VBtn
              >
            </div>
            <!-- De qué portal es la foto: las de alquileres son de terceros. -->
            <span v-if="galleryCredits[photo]" class="quick-view__credit">{{
              galleryCredits[photo]
            }}</span>
            <span v-if="pictureCount > 1" class="quick-view__counter">
              {{ t('photoN', { n: photo + 1, total: pictureCount }) }}
            </span>
          </div>
          <div v-if="showThumbs" class="quick-view__thumbs">
            <VBtn
              v-for="(url, index) in gallery"
              :key="url"
              variant="text"
              :ripple="false"
              class="quick-view__thumb"
              :class="{ 'quick-view__thumb--active': index === photo }"
              :aria-label="t('photoN', { n: index + 1, total: gallery.length })"
              :aria-pressed="index === photo"
              @click="photo = index"
            >
              <img class="cu-cover" :src="url" alt="" loading="lazy" referrerpolicy="no-referrer" />
            </VBtn>
            <!-- Las fotos que todavía no llegaron ya ocupan su lugar: la tira no salta al cargar. -->
            <span
              v-for="n in pendingPictures"
              :key="`pending-${n}`"
              class="quick-view__thumb-pending"
              aria-hidden="true"
            />
          </div>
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
            <h2 :id="titleId" class="quick-view__title">{{ title }}</h2>
            <p v-if="subtitle" class="quick-view__subtitle">{{ subtitle }}</p>
          </div>
          <VAlert
            v-for="notice in shownNotices"
            :key="notice.text"
            :type="notice.type"
            variant="outlined"
            density="compact"
          >
            {{ notice.text }}
          </VAlert>
          <p class="quick-view__price" data-testid="quick-view-price">
            {{ price }}
            <span v-if="priceLabel" class="quick-view__price-label">{{ priceLabel }}</span>
            <small v-if="priceNote">{{ priceNote }}</small>
          </p>
          <VAlert
            v-if="compare"
            type="success"
            :icon="compareIcon"
            density="compact"
            class="quick-view__compare"
          >
            {{ compare }}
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
              class="quick-view__seller-more"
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
        <div class="quick-view__primary">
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
    <DirectoryPhotoViewer
      v-model:open="viewerOpen"
      v-model:index="photo"
      :pictures="gallery"
      :credits="galleryCredits"
      :downloadable="downloadable"
      :title="title"
      :download-name="downloadName || slugifyText(title)"
    />
  </VDialog>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import type { QuickViewFact, QuickViewNotice } from '~/utils/directoryQuickView'
import { facebookGallery, facebookItemIdFromUrl, withFacebookFacts } from '~/utils/facebookItem'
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
    /** Qué se recorre: avisos, o modelos (la tabla de modelos de bicis y monopatines). */
    noun?: 'listing' | 'model'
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
    /** En el celular, la tira de miniaturas bajo la foto; sin ella quedan el dedo y el contador. */
    compactThumbs?: boolean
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
    compactThumbs: true,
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
const galleryEl = ref<HTMLElement | null>(null)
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
  withFacebookFacts(props.facts, facebook.value, { condition: t('condition'), brand: t('brand') })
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
const sellerText = computed(() =>
  facebook.value?.status === 'ok' ? facebook.value.description : null
)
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
const failed = ref(new Set<string>())
// Otro aviso empieza en su primera foto, o en la que se tocó en su tarjeta.
watch(listingId, () => {
  photo.value = startAt()
})
watch(
  () => gallery.value.length,
  length => {
    if (photo.value >= length) photo.value = 0
  }
)
const pictureCount = computed(() => Math.max(gallery.value.length, props.pictureTotal ?? 0))
/** Lugares reservados en la tira; con un tope, que una galería de 60 no la llene de cuadros. */
const pendingPictures = computed(() =>
  gallery.value.length ? Math.min(pictureCount.value - gallery.value.length, 12) : 0
)
const showThumbs = computed(
  () =>
    pictureCount.value > 1 && gallery.value.length > 0 && (props.compactThumbs || !compact.value)
)
function markFailed(url: string) {
  failed.value = new Set(failed.value).add(url)
}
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
const { saving, download: downloadPhoto } = usePhotoDownload()
const download = () =>
  downloadPhoto(
    gallery.value[photo.value],
    props.downloadName || slugifyText(props.title),
    photo.value + 1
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
      photos: 'Fotos del aviso',
      photoN: 'Foto {n} de {total}',
      photoOf: 'Foto {n} de {total}: {title}',
      loading: 'Cargando las fotos del aviso',
      detail: 'Ver ficha completa',
      detailShort: 'Ver ficha',
      original: 'Aviso original',
      download: 'Descargar la foto',
      fullscreen: 'Ver las fotos a pantalla completa',
      hide: 'Ocultar',
      hideKey: 'Ocultar este aviso de la lista (tecla O)',
      save: 'Guardar',
      saved: 'Guardado',
      saveKey: 'Guardar para ver después o comparar (tecla G)',
      savedList: 'Tus guardados ({n})',
      showCards: 'Ver los avisos de a una carta',
      showDetail: 'Ver la ficha corta del aviso',
      tryCards: 'Probar cartas',
      hintClose: 'Cerrar la ayuda',
      hiddenNotice: 'Aviso oculto. No vuelve a aparecer en esta lista.',
      undo: 'Deshacer',
      hintSwipe:
        'Pasá de aviso con Anterior y Siguiente, abajo. Si preferís deslizar, probá las cartas.',
      hintKeys:
        'Con el teclado: ← y → pasan de aviso, G guarda, O oculta y F pone la pantalla completa.',
      hintCards:
        'Arrastrá la carta: a la derecha la guardás, a la izquierda la ocultás. Tocá el centro para ver el detalle.',
      endTitle: 'Repasaste todos los avisos cargados',
      endSaved: 'Guardaste {n}. Desde tus guardados los podés comparar.',
      endNone: 'Volvé a la lista para cargar más o cambiar la búsqueda.',
      backToList: 'Volver a la lista',
      more: 'Más opciones',
      prevShort: 'Anterior',
      nextShort: 'Siguiente',
      enlarge: 'Ampliar',
      expand: 'Pantalla completa',
      expandExit: 'Salir de pantalla completa',
      expandKey: 'Ver los avisos a pantalla completa (tecla F)',
      expandExitKey: 'Volver a la ventana (tecla F)',
      sellerSays: 'Lo que dice el vendedor',
      readAll: 'Leer todo',
      readLess: 'Leer menos',
      facebookLogin: 'Puede pedirte iniciar sesión',
      facebookGone: {
        sold: 'Facebook dice que este aviso ya se vendió.',
        reserved: 'Facebook dice que está reservado.',
        paused: 'El vendedor lo pausó o lo sacó de Marketplace.',
      },
      seller: {
        otherPrice: 'En su texto, el vendedor escribe otro precio: «{quote}».',
        forParts: 'El vendedor escribe «{quote}»: puede que no funcione.',
        notWorking: 'El vendedor escribe «{quote}».',
        soldInText: 'El texto del vendedor dice «{quote}»: puede que ya no esté.',
      },
      condition: 'Estado',
      brand: 'Marca',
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
      photos: 'Listing photos',
      photoN: 'Photo {n} of {total}',
      photoOf: 'Photo {n} of {total}: {title}',
      loading: 'Loading the listing photos',
      detail: 'See full listing',
      detailShort: 'Full listing',
      original: 'Original listing',
      download: 'Download the photo',
      fullscreen: 'See the photos full screen',
      hide: 'Hide',
      hideKey: 'Hide this listing from the list (O key)',
      save: 'Save',
      saved: 'Saved',
      saveKey: 'Save to see later or compare (G key)',
      savedList: 'Your saved listings ({n})',
      showCards: 'See the listings one card at a time',
      showDetail: 'See the listing summary',
      tryCards: 'Try cards',
      hintClose: 'Close the tip',
      hiddenNotice: 'Listing hidden. It will not show up in this list again.',
      undo: 'Undo',
      hintSwipe:
        'Move between listings with Previous and Next, below. If you prefer swiping, try the cards.',
      hintKeys:
        'With the keyboard: ← and → move between listings, G saves, O hides and F goes full screen.',
      hintCards:
        'Drag the card: right to save it, left to hide it. Tap the middle to see the details.',
      endTitle: 'You went through all the loaded listings',
      endSaved: 'You saved {n}. You can compare them from your saved listings.',
      endNone: 'Go back to the list to load more or change the search.',
      backToList: 'Back to the list',
      more: 'More options',
      prevShort: 'Previous',
      nextShort: 'Next',
      enlarge: 'Enlarge',
      expand: 'Full screen',
      expandExit: 'Exit full screen',
      expandKey: 'See the listings full screen (F key)',
      expandExitKey: 'Back to the window (F key)',
      sellerSays: 'What the seller says',
      readAll: 'Read all',
      readLess: 'Read less',
      facebookLogin: 'It may ask you to log in',
      facebookGone: {
        sold: 'Facebook says this listing has already been sold.',
        reserved: 'Facebook says this listing is reserved.',
        paused: 'The seller paused it or took it off Marketplace.',
      },
      seller: {
        otherPrice: 'In their text, the seller gives another price: «{quote}».',
        forParts: 'The seller writes «{quote}»: it may not work.',
        notWorking: 'The seller writes «{quote}».',
        soldInText: "The seller's text says «{quote}»: it may be gone.",
      },
      condition: 'Condition',
      brand: 'Brand',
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
      photos: 'Fotos do anúncio',
      photoN: 'Foto {n} de {total}',
      photoOf: 'Foto {n} de {total}: {title}',
      loading: 'Carregando as fotos do anúncio',
      detail: 'Ver anúncio completo',
      detailShort: 'Ver anúncio',
      original: 'Anúncio original',
      download: 'Baixar a foto',
      fullscreen: 'Ver as fotos em tela cheia',
      hide: 'Ocultar',
      hideKey: 'Ocultar este anúncio da lista (tecla O)',
      save: 'Salvar',
      saved: 'Salvo',
      saveKey: 'Salvar para ver depois ou comparar (tecla G)',
      savedList: 'Seus salvos ({n})',
      showCards: 'Ver os anúncios um cartão por vez',
      showDetail: 'Ver o resumo do anúncio',
      tryCards: 'Testar cartões',
      hintClose: 'Fechar a dica',
      hiddenNotice: 'Anúncio oculto. Não volta a aparecer nesta lista.',
      undo: 'Desfazer',
      hintSwipe:
        'Passe de anúncio com Anterior e Próximo, embaixo. Se prefere deslizar, teste os cartões.',
      hintKeys: 'Com o teclado: ← e → passam de anúncio, G salva, O oculta e F põe em tela cheia.',
      hintCards:
        'Arraste o cartão: para a direita salva, para a esquerda oculta. Toque no meio para ver os detalhes.',
      endTitle: 'Você viu todos os anúncios carregados',
      endSaved: 'Você salvou {n}. Pode compará-los nos seus salvos.',
      endNone: 'Volte para a lista para carregar mais ou mudar a busca.',
      backToList: 'Voltar para a lista',
      more: 'Mais opções',
      prevShort: 'Anterior',
      nextShort: 'Próximo',
      enlarge: 'Ampliar',
      expand: 'Tela cheia',
      expandExit: 'Sair da tela cheia',
      expandKey: 'Ver os anúncios em tela cheia (tecla F)',
      expandExitKey: 'Voltar à janela (tecla F)',
      sellerSays: 'O que diz o vendedor',
      readAll: 'Ler tudo',
      readLess: 'Ler menos',
      facebookLogin: 'Pode pedir para você entrar',
      facebookGone: {
        sold: 'O Facebook diz que este anúncio já foi vendido.',
        reserved: 'O Facebook diz que este anúncio está reservado.',
        paused: 'O vendedor pausou o anúncio ou o tirou do Marketplace.',
      },
      seller: {
        otherPrice: 'No texto, o vendedor escreve outro preço: «{quote}».',
        forParts: 'O vendedor escreve «{quote}»: pode não funcionar.',
        notWorking: 'O vendedor escreve «{quote}».',
        soldInText: 'O texto do vendedor diz «{quote}»: pode já não estar disponível.',
      },
      condition: 'Estado',
      brand: 'Marca',
    },
  },
})
/** La clave del texto que nombra lo que se recorre: «Aviso anterior» o «Modelo anterior». */
function nounKey(key: 'prev' | 'next' | 'position' | 'positionAlone'): string {
  return props.noun === 'model' ? `model${key[0]!.toUpperCase()}${key.slice(1)}` : key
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
  if (target && galleryEl.value?.contains(target)) return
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
  () => !!props.review && props.open && !props.ended && !preferences.hintSeen.value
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
  /* Hasta 880 px de alto (antes 640): en una pantalla grande entra la ficha corta entera sin
     deslizar. */
  max-height: min(880px, calc(100dvh - 48px));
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
  font-size: 0.9375rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
  font-variant-numeric: tabular-nums;
}
/* Los botones dicen su palabra como se escribe, sin mayúsculas: se leen mejor. */
.quick-view .v-btn {
  text-transform: none;
  letter-spacing: normal;
}
.quick-view__back {
  min-height: 48px;
  padding-inline: 8px 12px;
  font-size: 0.9375rem;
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
  position: relative;
  /* La foto crece con la pantalla: 320 px en una notebook chica, hasta 560 en una grande. */
  min-height: clamp(320px, 60dvh, 560px);
  display: grid;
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
.quick-view__window,
.quick-view__window :deep(.v-window__container),
.quick-view__window :deep(.v-window-item) {
  height: 100%;
}
.quick-view__photo {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  cursor: zoom-in;
}
/* Descargar y pantalla completa, sobre la foto: botones redondos claros sobre el fondo oscuro. */
.quick-view__tools {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  gap: 8px;
  z-index: 1;
}
.quick-view__tools .v-btn {
  /* on-dark */
  background: rgba(255, 255, 255, 0.92);
  color: #141a2b;
  min-height: 40px;
}
.quick-view__tools .v-btn:not(.v-btn--icon) {
  padding-inline: 12px 14px;
  font-weight: 600;
}
/* Las flechas de la foto, también en el celular: 48 px, claras sobre el fondo oscuro. */
.quick-view__window :deep(.v-window__controls) {
  padding-inline: 8px;
}
.quick-view__window :deep(.v-window__controls .v-btn) {
  /* on-dark */
  width: 48px;
  height: 48px;
  background: rgba(255, 255, 255, 0.92);
  color: #141a2b;
}
.quick-view__nophoto {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 8px;
  height: 100%;
  min-height: 240px;
  color: #5d6780;
  font-size: 0.875rem;
}
/* El texto sobre el fondo oscuro fijo lleva su propia tinta (4,5:1), no la del ícono. */
.quick-view__nophoto span {
  color: #aab2c5;
}
.quick-view__counter {
  position: absolute;
  right: 12px;
  bottom: 12px;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.62);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.quick-view__credit {
  position: absolute;
  left: 12px;
  bottom: 12px;
  max-width: calc(100% - 96px);
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.62);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  pointer-events: none;
}
.quick-view__thumbs {
  display: flex;
  gap: 8px;
  padding: 12px;
  overflow-x: auto;
  /* Se desliza con el dedo o la rueda; la barra gris sobre el fondo oscuro sólo ensuciaba. */
  scrollbar-width: none;
}
/* Un VBtn sin su caja: la miniatura es la foto, con el borde de la elegida. */
.quick-view__thumb.v-btn {
  flex: 0 0 auto;
  width: 72px;
  min-width: 0;
  height: auto;
  aspect-ratio: 4 / 3;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  background: #121a2e;
  cursor: pointer;
}
.quick-view__thumb :deep(.v-btn__content) {
  width: 100%;
  height: 100%;
}
.quick-view__thumb.quick-view__thumb--active {
  border-color: rgb(var(--v-theme-primary));
}
.quick-view__thumb:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}
/* El lugar de una foto que todavía no llegó: la misma caja, sin foto. */
.quick-view__thumb-pending {
  flex: 0 0 auto;
  width: 72px;
  aspect-ratio: 4 / 3;
  border-radius: 8px;
  background: #121a2e;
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
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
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
  font-size: 1.75rem;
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
.quick-view__seller-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
}
.quick-view__seller-text {
  margin: 0;
  font-size: 0.9375rem;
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
  padding-inline: 0;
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
  font-size: 0.8125rem;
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
  font-size: 0.8125rem;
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
  font-size: 1.125rem;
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
  max-height: none;
  border-radius: 0;
  box-shadow: none;
}
.quick-view--expanded .quick-view__gallery {
  min-height: 0;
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
  max-height: none;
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
.quick-view--compact .quick-view__scroll {
  grid-area: scroll;
  display: block;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.quick-view--compact .quick-view__body {
  padding: 16px 16px 24px;
  overflow: visible;
}
.quick-view--compact .quick-view__gallery {
  min-height: 0;
  aspect-ratio: 4 / 3;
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
/*
 * Transición con nombre, no la de VDialog: el plugin registra Vuetify a mano y
 * VDialogTransition no está en la lista (mismo rodeo que components/directory/FilterPanel.vue).
 */
.quick-view-dialog > .v-overlay__content.quick-view-transition-enter-active,
.quick-view-dialog > .v-overlay__content.quick-view-transition-leave-active {
  transition:
    opacity 180ms cubic-bezier(0.16, 1, 0.3, 1),
    transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
}
.quick-view-dialog > .v-overlay__content.quick-view-transition-enter-from,
.quick-view-dialog > .v-overlay__content.quick-view-transition-leave-to {
  opacity: 0;
  transform: translateY(16px);
}
@media (prefers-reduced-motion: reduce) {
  .quick-view-dialog > .v-overlay__content {
    transition: none !important;
  }
}
/* El diálogo recibe el foco para atraparlo adentro; el anillo visible es el de cada control,
   no un rectángulo alrededor de la tarjeta redondeada. */
.quick-view-dialog > .v-overlay__content:focus-visible {
  outline: none;
}
</style>
