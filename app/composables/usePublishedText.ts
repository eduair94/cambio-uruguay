import { publishedDay, publishedText } from '~/utils/publishedAgo'

/**
 * Cuándo se publicó un aviso, con su antigüedad: «hace 11 semanas · 5 oct 2026»
 * (utils/publishedAgo.ts); null sin fecha. La antigüedad se escribe al montar: depende de la hora, y
 * una página servida desde la caché la diría distinta que el navegador. En el HTML del servidor va
 * sólo el día.
 */
export function usePublishedText(at: () => string | null | undefined): ComputedRef<string | null> {
  const { locale } = useI18n()
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })
  return computed(
    () =>
      (mounted.value ? publishedText(at(), locale.value) : null) ?? publishedDay(at(), locale.value)
  )
}
