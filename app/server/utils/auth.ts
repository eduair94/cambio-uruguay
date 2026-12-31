import { createError, type H3Event } from 'h3'
import { adminAuth } from './firebaseAdmin'
import { oauthTokenOf, requireOAuthSession } from './oauthSession'

export interface AuthedUser {
  uid: string
  email: string | null
  /** El correo de la sesión está verificado (Google lo está siempre; correo y contraseña, tras el enlace). */
  emailVerified: boolean
  /** Sesión de invitado (Firebase anónimo): no identifica a nadie. */
  anonymous: boolean
  /**
   * Cómo se inició ESTA sesión (`google.com`, `password`, `custom`, `anonymous`…), según Firebase; `oauth`
   * si el pedido lo hace una aplicación que la persona conectó (server/utils/oauthSession.ts).
   */
  signInProvider: string | null
  /** Los `sub` de Google vinculados a la cuenta, tal como los firma Firebase en el token. */
  googleSubs: string[]
}

export async function requireUser(event: H3Event): Promise<AuthedUser> {
  const header = event.node.req.headers['authorization']
  if (!header || !header.startsWith('Bearer ')) {
    throw createError({ statusCode: 401, statusMessage: 'Missing bearer token' })
  }
  const oauthToken = oauthTokenOf(event)
  if (oauthToken) {
    const { account } = await requireOAuthSession(event, oauthToken)
    return {
      uid: account.uid,
      email: account.email ?? null,
      emailVerified: account.emailVerified === true,
      anonymous: false,
      signInProvider: 'oauth',
      googleSubs: [],
    }
  }
  const token = header.slice('Bearer '.length).trim()
  try {
    const decoded = await adminAuth().verifyIdToken(token)
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      emailVerified: decoded.email_verified === true,
      anonymous: decoded.firebase?.sign_in_provider === 'anonymous',
      signInProvider: decoded.firebase?.sign_in_provider ?? null,
      googleSubs: ((decoded.firebase?.identities?.['google.com'] as unknown[]) || []).map(String),
    }
  } catch {
    throw createError({ statusCode: 401, statusMessage: 'Invalid token' })
  }
}

/** Igual que {@link requireUser}, pero sin sesión devuelve `null` en vez de 401 (páginas públicas). */
export async function optionalUser(event: H3Event): Promise<AuthedUser | null> {
  try {
    return await requireUser(event)
  } catch {
    return null
  }
}
