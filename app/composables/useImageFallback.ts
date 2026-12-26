/**
 * Una foto de otro sitio puede fallar ANTES de hidratar (las de Facebook vencen a los ~4 días), cuando
 * todavía nadie escucha su `error`: se mira también al montar. Con `failed`, se dibuja el ícono.
 */
export function useImageFallback(
  image: Ref<HTMLImageElement | null>,
  src: () => string | null | undefined
) {
  const failed = ref(false)
  onMounted(() => {
    if (image.value?.complete && !image.value.naturalWidth) failed.value = true
  })
  watch(src, () => (failed.value = false))
  return failed
}
