/**
 * The tweaks the player last set for a crew they host, kept in the browser so the next crew they make starts with them.
 */
import {readonly, ref} from 'vue'
import {parseTweaks, STANDARD_TWEAKS, type MissionTweaks} from '@/game/mission_tweaks'

const STORAGE_KEY = 'underpressure.tweaks' // where the browser keeps the tweaks

const tweaks = ref<MissionTweaks>({
  ...STANDARD_TWEAKS,
}) // the tweaks set; standard until the player moves a slider

/** The tweaks set for the next crew the player hosts; changed only through saveCrewTweaks */
export const crewTweaks = readonly(tweaks)

/**
 * Reads the tweaks the browser kept, as the page does when it opens. Garbled ones count as standard, and so does a
 * browser that won't let the page read its storage.
 */
export function loadCrewTweaks(): void {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    tweaks.value = parseTweaks(stored === null ? null : JSON.parse(stored))
  } catch {
    tweaks.value = {
      ...STANDARD_TWEAKS,
    }
  }
}

/**
 * Keeps new tweaks, for this visit and later ones, each kept on its slider.
 * @param next The tweaks set.
 */
export function saveCrewTweaks(next: MissionTweaks): void {
  tweaks.value = parseTweaks(next)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tweaks.value))
  } catch {
    // The browser won't store them (storage full or blocked): they last until the page is closed
  }
}

loadCrewTweaks()
