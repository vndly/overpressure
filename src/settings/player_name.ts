/**
 * The player's name: asked for once, before anything else, and kept in the browser so later visits know it.
 * The home screen's settings change it.
 */
import {readonly, ref} from 'vue'

export const PLAYER_NAME_MAX_LENGTH = 20 // the most characters a name may have

const STORAGE_KEY = 'overpressure.playerName' // where the browser keeps the name; still under the game's first name, so names saved before the rename carry over

const name = ref<string | null>(null) // the player's name; null until one is given

/** The player's name, or null until one is given; changed only through savePlayerName */
export const playerName = readonly(name)

/**
 * A name as it is kept: trimmed of spaces at both ends. Returns null when nothing is left or it is too long.
 * @param typed The name as typed.
 */
export function cleanPlayerName(typed: string): string | null {
  const trimmed = typed.trim()
  return trimmed.length > 0 && trimmed.length <= PLAYER_NAME_MAX_LENGTH ? trimmed : null
}

/**
 * Reads the name the browser kept, as the page does when it opens. A blank or too long name counts as none,
 * and so does a browser that won't let the page read its storage.
 */
export function loadPlayerName(): void {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    name.value = stored === null ? null : cleanPlayerName(stored)
  } catch {
    name.value = null
  }
}

/**
 * Keeps a new name, for this visit and later ones. Returns false, keeping the old name, when the new one is blank
 * or too long.
 * @param typed The name as typed.
 */
export function savePlayerName(typed: string): boolean {
  const cleaned = cleanPlayerName(typed)
  if (cleaned === null) {
    return false
  }
  name.value = cleaned
  try {
    window.localStorage.setItem(STORAGE_KEY, cleaned)
  } catch {
    // The browser won't store it (storage full or blocked): the name lasts until the page is closed
  }
  return true
}

loadPlayerName()
