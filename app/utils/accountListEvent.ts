/**
 * A list of saved adverts changed in this tab. The account's copy (services/accountListSync.ts) listens
 * when somebody is signed in; without an account nobody does. The `storage` event only reaches other tabs.
 */
export const ACCOUNT_LIST_EVENT = 'cu:saved-list'

export function announceSavedList(storage: string): void {
  if (typeof window !== 'undefined')
    window.dispatchEvent(new CustomEvent(ACCOUNT_LIST_EVENT, { detail: storage }))
}
