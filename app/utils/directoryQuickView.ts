/** Lo que muestra la vista rápida de un aviso (components/directory/QuickView.vue). */
export interface QuickViewFact {
  label: string
  value: string
}

/** Lo que el propio aviso declara o lo que nosotros dedujimos, arriba del precio. */
export interface QuickViewNotice {
  type: 'warning' | 'info'
  text: string
}
