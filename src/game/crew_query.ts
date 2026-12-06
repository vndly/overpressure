/**
 * Reads the crew size from the address bar, where ?crew=N tries the balance of a bigger crew.
 */
import {clampCrewSize} from '@/game/balance'

/**
 * The crew size a ?crew= query asks for: 1 when missing or unreadable, clamped to the sizes the balance covers.
 * @param value The query value as the router gives it: a string, a list of them, or nothing.
 */
export function crewSizeFromQuery(value: unknown): number {
  const text: unknown = Array.isArray(value) ? value[0] : value
  if (typeof text !== 'string' || text === '') {
    return 1
  }
  const size = Number(text)
  return Number.isFinite(size) ? clampCrewSize(size) : 1
}
