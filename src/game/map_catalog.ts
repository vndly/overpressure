/**
 * Every map a mission can be played on, the one the address asks for with ?map=, and the parsed seabed of each.
 */
import {HARRIER_WARREN} from '@/game/harrier_warren_layout'
import {KESTREL_TRENCH} from '@/game/kestrel_trench_layout'
import {MissionMap, type MapLayout} from '@/game/mission_map'
import {PETREL_GROTTO} from '@/game/petrel_grotto_layout'

/** The maps, in the order the map selector shows them */
export const MAP_IDS = [
  'kestrel',
  'petrel',
  'harrier',
] as const

/** A map's name in the address and in the browser's storage */
export type MapId = (typeof MAP_IDS)[number]

/** The map played when none was chosen */
export const DEFAULT_MAP: MapId = 'kestrel'

/** Each map's hand-drawn layout */
export const MAP_LAYOUTS: Record<MapId, MapLayout> = {
  kestrel: KESTREL_TRENCH,
  petrel: PETREL_GROTTO,
  harrier: HARRIER_WARREN,
}

const parsedMaps = new Map<MapId, MissionMap>() // each map's seabed, parsed once, so its chart lines are worked out once

/**
 * Whether a value names one of the maps.
 * @param value Anything.
 */
export function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && (MAP_IDS as readonly string[]).includes(value)
}

/**
 * The map a ?map= query asks for: the default when missing or unknown.
 * @param value The query value as the router gives it: a string, a list of them, or nothing.
 */
export function mapIdFromQuery(value: unknown): MapId {
  const text: unknown = Array.isArray(value) ? value[0] : value
  return isMapId(text) ? text : DEFAULT_MAP
}

/**
 * A map's seabed, parsed once and shared, for the pictures of its chart.
 * @param id The map.
 */
export function catalogMap(id: MapId): MissionMap {
  const known = parsedMaps.get(id)
  if (known !== undefined) {
    return known
  }
  const map = new MissionMap(MAP_LAYOUTS[id])
  parsedMaps.set(id, map)
  return map
}
