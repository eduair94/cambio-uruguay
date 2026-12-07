import { createHmac } from 'node:crypto'
import { encodeCard, type SocialCard } from '../../utils/socialCards'

/** Largo de la firma en base64url; el mismo que `SIG_LENGTH` de `classes/socialcards/card.ts`. */
export const SOCIAL_CARD_SIG_LENGTH = 22

export function signSocialCard(payload: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(payload)
    .digest('base64url')
    .slice(0, SOCIAL_CARD_SIG_LENGTH)
}

/** La URL de la tarjeta en la API, firmada. Sin secreto no hay URL: la API no la dibujaría. */
export function socialCardUrlWith(
  card: SocialCard,
  secret: string,
  apiBase: string
): string | null {
  if (!secret) return null
  const payload = encodeCard(card)
  return `${apiBase.replace(/\/+$/, '')}/social-card/${payload}.${signSocialCard(payload, secret)}.png`
}

/**
 * Con la configuración del servidor. La base es la PÚBLICA de la API (`api.cambio-uruguay.com`):
 * la URL la piden IFTTT, LinkedIn y X desde afuera, no el servidor del app.
 */
export function socialCardUrl(card: SocialCard): string | null {
  const config = useRuntimeConfig()
  return socialCardUrlWith(
    card,
    String(config.socialCardSecret || ''),
    String(config.public.apiBase || 'https://api.cambio-uruguay.com')
  )
}
