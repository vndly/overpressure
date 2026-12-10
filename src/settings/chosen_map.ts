/**
 * The map the player last chose on the home screen, kept in the browser so the home screen shows it on later visits.
 */
import {readonly, ref} from 'vue'
import {DEFAULT_MAP, isMapId, type MapId} from '@/game/map_catalog'

const STORAGE_KEY = 'underpressure.map' // where the browser keeps the choice

const chosen = ref<MapId>(DEFAULT_MAP) // the map chosen; the default until the player picks another

/** The map chosen on the home screen; changed only through chooseMap */
export const chosenMap = readonly(chosen)

/**
 * Reads the choice the browser kept, as the page does when it opens. A map that no longer exists counts as none, and
 * so does a browser that won't let the page read its storage.
 */
export function loadChosenMap(): void {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    chosen.value = isMapId(stored) ? stored : DEFAULT_MAP
  } catch {
    chosen.value = DEFAULT_MAP
  }
}

/**
 * Keeps a new choice, for this visit and later ones.
 * @param id The map chosen.
 */
export function chooseMap(id: MapId): void {
  chosen.value = id
  try {
    window.localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // The browser won't store it (storage full or blocked): the choice lasts until the page is closed
  }
}

loadChosenMap()
