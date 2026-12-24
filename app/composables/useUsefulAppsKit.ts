// Las casillas "Ya la tengo" del kit de /apps-utiles-uruguay (localStorage `cu_apps_kit`).
import { USEFUL_APPS_KIT_STORAGE, usefulAppsKitSanitize } from '~/utils/usefulAppsContent'

export const useUsefulAppsKit = () =>
  useStoredChecklist(USEFUL_APPS_KIT_STORAGE, usefulAppsKitSanitize)
