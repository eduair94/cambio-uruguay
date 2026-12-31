import { defineStore } from 'pinia'
import { loadFirebaseAuth, loadedFirebaseAuth } from '~/services/firebaseLazy'
import { isFreshAccount } from '~/utils/firstStep'

interface AuthUser {
  uid: string
  email: string | null
  name: string | null
  photo: string | null
  emailVerified: boolean
  /** A guest Firebase session: a browser, not a person (the ad-free offer treats it as signed out). */
  isAnonymous?: boolean
}

const MAGIC_LINK_EMAIL_KEY = 'cu_magic_email'

// Resolves the first time onAuthStateChanged reports in (via setUser), so
// authenticated requests can wait for the session to be restored instead of
// firing with no token on a cold page load.
let resolveReady: (() => void) | null = null
const readyGate = new Promise<void>(resolve => {
  resolveReady = resolve
})

/** Openings a guest session does not satisfy. `ad-free`: the sign-in that comes before removing ads
 *  (composables/useAdFreeOffer.ts). `account`: a step that needs an e-mail (pages/empresas.vue). */
export type AuthDialogReason = 'ad-free' | 'account'

// How long the login may wait for a session that is on its way before the reader gets the form
// anyway (a chunk, a request or a database that never answers). One that arrives later still closes
// the dialog.
const SESSION_WAIT_MS = 15_000

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as AuthUser | null,
    ready: false,
    /** This browser holds a saved session and Firebase is still bringing it back
     *  (plugins/firebase.client.ts). */
    restoring: false,
    /** The page arrived with something to sign in with (an emailed link, Discord's token) and that
     *  sign-in is under way. Apart from `restoring`: Firebase reports "signed out" first. */
    handoffPending: false,
    registering: false,
    dialogOpen: false,
    /** Why the dialog was opened, when the reason changes what it says (components/AuthDialog.vue). */
    dialogReason: null as AuthDialogReason | null,
    googlePending: false,
    error: null as string | null,
    notice: null as string | null,
    /** The first session of an account created a moment ago (utils/firstStep.ts): the layout
     *  then offers its first step (components/FirstStepDialog.vue). */
    freshAccount: false,
  }),

  getters: {
    isLoggedIn: state => !!state.user,
    /** A session is on its way: asking the reader to sign in now would be asking for nothing. */
    sessionPending: state => !state.user && (state.restoring || state.handoffPending),
  },

  actions: {
    setUser(fb: any | null) {
      const sessionArrived = Boolean(fb) && !this.user
      this.ready = true
      this.restoring = false
      if (fb) this.handoffPending = false
      if (resolveReady) {
        resolveReady()
        resolveReady = null
      }
      this.user = fb
        ? {
            uid: fb.uid,
            email: fb.email ?? null,
            name: fb.displayName ?? null,
            photo: fb.photoURL ?? null,
            emailVerified: !!fb.emailVerified,
            isAnonymous: !!fb.isAnonymous,
          }
        : null
      this.freshAccount = Boolean(fb && !fb.isAnonymous && isFreshAccount(fb.metadata, Date.now()))
      // Opened before the session came back: the reader is already signed in, there is nothing left
      // to ask, unless they are a guest and the step needs an account. Opened later («Cambiar de
      // cuenta»), the dialog is the reader's and stays. `register` closes it by itself, once the
      // verification e-mail went out.
      if (sessionArrived && !this.registering && !(this.dialogReason && fb.isAnonymous))
        this.closeDialog()
    },

    /** A session is on its way: hold the login until it arrives, for a limited time. */
    expectSession(source: 'restoring' | 'handoffPending') {
      this[source] = true
      setTimeout(() => {
        this[source] = false
      }, SESSION_WAIT_MS)
    },

    async getToken(): Promise<string | null> {
      // Wait for the first auth-state resolution (capped) so a cold-load
      // request doesn't fire before the session is restored.
      if (!this.ready) {
        await Promise.race([readyGate, new Promise(resolve => setTimeout(resolve, 3000))])
      }
      // No user means no token: asking for one must not pull the SDK in.
      const fb = this.user ? await loadFirebaseAuth() : loadedFirebaseAuth()
      const current = fb?.fbAuth().currentUser
      return current ? current.getIdToken() : null
    },

    openDialog(reason: AuthDialogReason | null = null) {
      this.error = null
      this.notice = null
      this.dialogReason = reason
      this.dialogOpen = true
      // Load the SDK while the visitor reads the dialog, so the sign-in click opens its popup
      // within the click's user activation instead of waiting on a chunk download.
      if (import.meta.client) void loadFirebaseAuth().catch(() => {})
    },
    closeDialog() {
      this.dialogOpen = false
    },

    async signInWithGoogle() {
      if (this.googlePending) return
      this.googlePending = true
      this.error = null
      try {
        const fb = await loadFirebaseAuth()
        await fb.signInWithPopup(fb.fbAuth(), new fb.GoogleAuthProvider())
        this.closeDialog()
      } catch (e: any) {
        if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e?.code))
          this.error = e?.code ?? e?.message ?? 'error'
      } finally {
        this.googlePending = false
      }
    },

    async signInAsGuest() {
      this.error = null
      try {
        const fb = await loadFirebaseAuth()
        await fb.signInAnonymously(fb.fbAuth())
        this.closeDialog()
      } catch (e: any) {
        this.error = e?.code ?? e?.message ?? 'error'
      }
    },

    async signInWithEmail(email: string, password: string) {
      this.error = null
      try {
        const fb = await loadFirebaseAuth()
        await fb.signInWithEmailAndPassword(fb.fbAuth(), email, password)
        this.closeDialog()
      } catch (e: any) {
        this.error = e?.code ?? e?.message ?? 'error'
      }
    },

    async register(email: string, password: string) {
      this.error = null
      this.registering = true
      try {
        const fb = await loadFirebaseAuth()
        const cred = await fb.createUserWithEmailAndPassword(fb.fbAuth(), email, password)
        await fb.sendEmailVerification(cred.user)
        this.notice = 'auth.verifySent'
        this.closeDialog()
      } catch (e: any) {
        this.error = e?.code ?? e?.message ?? 'error'
      } finally {
        this.registering = false
      }
    },

    async sendMagicLink(email: string) {
      this.error = null
      try {
        const url = `${window.location.origin}/cuenta?magic=1`
        const fb = await loadFirebaseAuth()
        await fb.sendSignInLinkToEmail(fb.fbAuth(), email, { url, handleCodeInApp: true })
        window.localStorage.setItem(MAGIC_LINK_EMAIL_KEY, email)
        this.notice = 'auth.magicSent'
      } catch (e: any) {
        this.error = e?.code ?? e?.message ?? 'error'
      }
    },

    async resetPassword(email: string) {
      this.error = null
      try {
        const fb = await loadFirebaseAuth()
        await fb.sendPasswordResetEmail(fb.fbAuth(), email)
        this.notice = 'auth.resetSent'
      } catch (e: any) {
        this.error = e?.code ?? e?.message ?? 'error'
      }
    },

    async refreshUser(): Promise<void> {
      const current = (await loadFirebaseAuth()).fbAuth().currentUser
      if (!current) {
        this.setUser(null)
        return
      }
      await current.reload()
      await current.getIdToken(true)
      this.setUser(current)
    },

    async verifyEmail(): Promise<boolean> {
      this.error = null
      const fb = await loadFirebaseAuth()
      const current = fb.fbAuth().currentUser
      if (!current?.email || current.isAnonymous) {
        this.error = 'auth/required'
        return false
      }
      try {
        await fb.sendEmailVerification(current)
        this.notice = 'auth.verifySent'
        return true
      } catch (error: any) {
        this.error = error?.code ?? 'auth/verification-failed'
        return false
      }
    },

    async logout() {
      if (import.meta.client && typeof window !== 'undefined') {
        const { revokeBrowserPush } = await import('~/services/firebaseMessagingApi')
        if (!(await revokeBrowserPush(await this.getToken()))) {
          this.error = 'push/revocation-failed'
          throw new Error('push/revocation-failed')
        }
      }
      // The last adverts saved go to the account while there is still a session.
      await import('~/services/accountListSync')
        .then(({ flushAccountLists }) => flushAccountLists())
        .catch(() => {})
      const fb = await loadFirebaseAuth()
      await fb.signOut(fb.fbAuth())
      this.user = null
    },
  },
})
