import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

import { useAuthStore } from '../../stores/auth'

// Hoisted so the vi.mock factory (also hoisted) can reference these safely.
const h = vi.hoisted(() => ({
  signInWithPopup: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  sendSignInLinkToEmail: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  signOut: vi.fn(),
  sendEmailVerification: vi.fn(),
  currentUser: null as any,
  revokeBrowserPush: vi.fn(),
}))
vi.mock('../../services/firebaseMessagingApi', () => ({ revokeBrowserPush: h.revokeBrowserPush }))

vi.mock('../../services/firebaseAuthApi', () => ({
  fbAuth: () => ({ currentUser: h.currentUser }),
  GoogleAuthProvider: vi.fn(),
  signInWithPopup: h.signInWithPopup,
  signInWithEmailAndPassword: h.signInWithEmailAndPassword,
  createUserWithEmailAndPassword: h.createUserWithEmailAndPassword,
  sendSignInLinkToEmail: h.sendSignInLinkToEmail,
  sendPasswordResetEmail: h.sendPasswordResetEmail,
  signOut: h.signOut,
  sendEmailVerification: h.sendEmailVerification,
}))

beforeEach(() => {
  setActivePinia(createPinia())
  Object.values(h).forEach(m => {
    if (typeof m === 'function') m.mockReset()
  })
  h.currentUser = null
  vi.unstubAllGlobals()
})

describe('auth store', () => {
  it('starts logged out', () => {
    const s = useAuthStore()
    expect(s.isLoggedIn).toBe(false)
  })

  it('setUser maps a firebase user', () => {
    const s = useAuthStore()
    s.setUser({ uid: 'u1', email: 'a@b.com', displayName: 'A', photoURL: 'p', emailVerified: true })
    expect(s.isLoggedIn).toBe(true)
    expect(s.user).toMatchObject({ uid: 'u1', email: 'a@b.com', name: 'A', emailVerified: true })
  })

  it('signInWithEmail records an error message on failure', async () => {
    h.signInWithEmailAndPassword.mockRejectedValueOnce(
      Object.assign(new Error('x'), { code: 'auth/wrong-password' })
    )
    const s = useAuthStore()
    await s.signInWithEmail('a@b.com', 'bad')
    expect(s.error).toBe('auth/wrong-password')
  })

  it('opens only one Google popup while sign-in is pending and releases the busy state', async () => {
    let finish: () => void = () => {}
    h.signInWithPopup.mockReturnValue(
      new Promise<void>(resolve => {
        finish = resolve
      })
    )
    const store = useAuthStore()
    store.openDialog()
    const firstAttempt = store.signInWithGoogle()
    expect(store.googlePending).toBe(true)
    await store.signInWithGoogle()
    expect(h.signInWithPopup).toHaveBeenCalledOnce()
    finish()
    await firstAttempt
    expect(store.googlePending).toBe(false)
    expect(store.dialogOpen).toBe(false)
  })

  it('lets users cancel Google sign-in without an error and retry later', async () => {
    h.signInWithPopup.mockRejectedValueOnce({ code: 'auth/popup-closed-by-user' })
    const store = useAuthStore()
    store.openDialog()
    await store.signInWithGoogle()
    expect(store.error).toBeNull()
    expect(store.googlePending).toBe(false)
    expect(store.dialogOpen).toBe(true)
    await store.signInWithGoogle()
    expect(h.signInWithPopup).toHaveBeenCalledTimes(2)
  })

  it('keeps actionable Google failures visible and allows retrying', async () => {
    h.signInWithPopup.mockRejectedValueOnce({ code: 'auth/popup-blocked' })
    const store = useAuthStore()
    await store.signInWithGoogle()
    expect(store.error).toBe('auth/popup-blocked')
    expect(store.googlePending).toBe(false)
  })

  it('logout clears the user', async () => {
    h.signOut.mockResolvedValueOnce(undefined)
    const s = useAuthStore()
    s.setUser({ uid: 'u1', email: null, displayName: null, photoURL: null, emailVerified: false })
    await s.logout()
    expect(s.user).toBeNull()
  })

  it('refreshes verification and forces a fresh ID token before remapping the account', async () => {
    h.currentUser = {
      uid: 'u1',
      email: 'a@b.com',
      emailVerified: false,
      reload: vi.fn(async () => {
        h.currentUser.emailVerified = true
      }),
      getIdToken: vi.fn(),
    }
    const store = useAuthStore()
    await store.refreshUser()
    expect(h.currentUser.reload).toHaveBeenCalledOnce()
    expect(h.currentUser.getIdToken).toHaveBeenCalledWith(true)
    expect(store.user?.emailVerified).toBe(true)
  })

  it('verification requires a non-anonymous mailbox and is explicit', async () => {
    const store = useAuthStore()
    expect(await store.verifyEmail()).toBe(false)
    h.currentUser = { uid: 'u1', email: 'a@b.com', isAnonymous: false }
    expect(await store.verifyEmail()).toBe(true)
    expect(h.sendEmailVerification).toHaveBeenCalledWith(h.currentUser)
  })

  // Reported 2026-12-29: the login button worked while the saved session was still loading, and the
  // dialog stayed open over the page of a reader already signed in.
  describe('while a session is on its way', () => {
    const reader = { uid: 'u1', email: 'a@b.com' }

    it('closes a dialog opened before the saved session came back', () => {
      const s = useAuthStore()
      s.restoring = true
      s.openDialog()
      expect(s.sessionPending).toBe(true)
      s.setUser(reader)
      expect(s.dialogOpen).toBe(false)
      expect(s.sessionPending).toBe(false)
    })

    it('gives the form back when a hand-off never answers', () => {
      vi.useFakeTimers()
      const s = useAuthStore()
      s.expectSession('handoffPending')
      vi.advanceTimersByTime(14_000)
      expect(s.sessionPending).toBe(true)
      vi.advanceTimersByTime(1_000)
      expect(s.sessionPending).toBe(false)
      vi.useRealTimers()
    })

    it('closes it also when the SDK failed first and the session came with the retry', () => {
      const s = useAuthStore()
      s.setUser(null)
      s.openDialog()
      s.setUser(reader)
      expect(s.dialogOpen).toBe(false)
    })

    it('gives the form back when there was no session after all', () => {
      const s = useAuthStore()
      s.restoring = true
      s.openDialog()
      s.setUser(null)
      expect(s.dialogOpen).toBe(true)
      expect(s.sessionPending).toBe(false)
    })

    it('keeps waiting for a hand-off after Firebase first reports signed out', () => {
      const s = useAuthStore()
      s.restoring = true
      s.handoffPending = true
      s.setUser(null)
      s.openDialog()
      expect(s.sessionPending).toBe(true)
      s.setUser(reader)
      expect(s.dialogOpen).toBe(false)
      expect(s.sessionPending).toBe(false)
    })

    it('shows why the verification e-mail failed instead of closing on the new account', async () => {
      const s = useAuthStore()
      h.createUserWithEmailAndPassword.mockImplementationOnce(async () => {
        s.setUser(reader)
        return { user: reader }
      })
      h.sendEmailVerification.mockRejectedValueOnce({ code: 'auth/too-many-requests' })
      s.openDialog()
      await s.register('a@b.com', 'secret')
      expect(s.dialogOpen).toBe(true)
      expect(s.error).toBe('auth/too-many-requests')
      expect(s.registering).toBe(false)
    })

    it.each(['ad-free', 'account'] as const)('stays for a guest when the step is %s', reason => {
      const s = useAuthStore()
      s.restoring = true
      s.openDialog(reason)
      s.setUser({ uid: 'g1', isAnonymous: true })
      expect(s.dialogOpen).toBe(true)
      expect(s.sessionPending).toBe(false)
    })

    it('leaves «Cambiar de cuenta» alone when the signed-in user is refreshed', () => {
      const s = useAuthStore()
      s.setUser(reader)
      s.openDialog()
      s.setUser(reader)
      expect(s.dialogOpen).toBe(true)
    })
  })

  it('does not claim logout completed when both device revocation routes failed', async () => {
    vi.stubGlobal('window', {})
    h.currentUser = { getIdToken: vi.fn().mockResolvedValue('id-token') }
    h.revokeBrowserPush.mockResolvedValue(false)
    const store = useAuthStore()
    store.setUser({ uid: 'u1' })
    await expect(store.logout()).rejects.toThrow('push/revocation-failed')
    expect(h.signOut).not.toHaveBeenCalled()
    expect(store.user?.uid).toBe('u1')
  })
})
