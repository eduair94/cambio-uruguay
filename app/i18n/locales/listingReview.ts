/**
 * Los textos del modo repaso que dice la página y no la vista rápida (docs/app/MODO_REPASO.md).
 * Son globales porque los usa `composables/useListingReview.ts`, que corre dentro del setup de
 * cada directorio: un segundo `useI18n` local en el mismo componente se ignora sin error.
 */
export const listingReviewMessages = {
  es: { hidden: 'Aviso oculto. No vuelve a aparecer en esta lista.' },
  en: { hidden: 'Listing hidden. It will not show up in this list again.' },
  pt: { hidden: 'Anúncio oculto. Não volta a aparecer nesta lista.' },
}
